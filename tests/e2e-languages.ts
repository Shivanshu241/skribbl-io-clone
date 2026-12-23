import assert from 'node:assert/strict';
import { io, type Socket } from 'socket.io-client';
import { LANGUAGES, SOCKET_EVENTS } from '../src/shared/constants';
import type { AckResult, JoinSuccessPayload, RoomStateView } from '../src/shared/types';
import {
  WORD_BANKS,
  buildWordHint,
  containsSecretWord,
  getWordBankForLanguage,
  isCloseGuess,
  matchesGuess,
  normalizeForComparison,
  pickWordChoices,
  resolveLanguage,
  splitGraphemes,
} from '../server/words';

const SERVER_URL = process.env.TEST_SERVER_URL || 'http://127.0.0.1:3000';

function connectClient(): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const s = io(SERVER_URL, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
    });
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}

function emitAck<T = Record<string, never>>(
  socket: Socket,
  event: string,
  payload?: unknown
): Promise<AckResult<T>> {
  return new Promise((resolve) => {
    if (payload === undefined) {
      socket.emit(event, (res: AckResult<T>) => resolve(res));
    } else {
      socket.emit(event, payload, (res: AckResult<T>) => resolve(res));
    }
  });
}

function waitForEvent<T>(socket: Socket, event: string, timeoutMs = 6000): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), timeoutMs);
    socket.once(event, (data: T) => {
      clearTimeout(t);
      resolve(data);
    });
  });
}

async function runUnitChecks() {
  console.log('Unit 1) Checking word bank counts & uniqueness for all 7 languages...');
  const englishSet = new Set(WORD_BANKS.English);
  for (const lang of LANGUAGES) {
    const bank = WORD_BANKS[lang];
    assert.ok(Array.isArray(bank), `${lang} bank must exist`);
    assert.ok(bank.length >= 150, `${lang} bank should have >=150 words (got ${bank.length})`);
    assert.equal(new Set(bank).size, bank.length, `${lang} bank must not contain duplicates`);
    if (lang !== 'English') {
      const overlap = bank.filter((w) => englishSet.has(w)).length;
      const ratio = overlap / bank.length;
      assert.ok(ratio < 0.25, `${lang} bank overlaps too heavily with English (${overlap}/${bank.length})`);
    }
    console.log(`   - ${lang}: ${bank.length} unique words`);
  }

  console.log('Unit 2) Checking unsupported/empty language fallback & empty custom words...');
  assert.equal(resolveLanguage('Klingon'), 'English');
  assert.equal(resolveLanguage(''), 'English');
  assert.equal(resolveLanguage(undefined), 'English');
  assert.equal(resolveLanguage('spanish'), 'Spanish');
  assert.deepEqual(getWordBankForLanguage('NonExistent'), WORD_BANKS.English);

  const fallbackChoices = pickWordChoices(3, new Set(), '   , , ', true, 'Spanish');
  assert.equal(fallbackChoices.length, 3);
  const spanishSet = new Set(WORD_BANKS.Spanish);
  assert.ok(
    fallbackChoices.every((w) => spanishSet.has(w)),
    `Empty custom words with useCustomWordsOnly must fall back to Spanish bank: ${JSON.stringify(fallbackChoices)}`
  );

  console.log('Unit 3) Checking Unicode/diacritic guess matching & Devanagari graphemes...');
  assert.equal(matchesGuess('AVION', 'avión'), true);
  assert.equal(matchesGuess('  avión  ', 'avión'), true);
  assert.equal(matchesGuess('cafe', 'café'), true);
  assert.equal(matchesGuess('konig', 'könig'), true);
  assert.equal(matchesGuess('coracao', 'coração'), true);
  assert.equal(matchesGuess('falo', 'falò'), true);
  assert.equal(containsSecretWord('hint: avion!', 'avión'), true);
  assert.equal(matchesGuess('किताब', 'किताब'), true);
  assert.equal(matchesGuess('किता', 'किताब'), false);
  assert.equal(isCloseGuess('avoin', 'avión'), true);

  // Verify Hindi Devanagari combining marks stay attached to base consonant
  const hindiUnits = splitGraphemes('किताब');
  assert.equal(hindiUnits.length, 3, `Expected 3 Hindi graphemes for किताब, got ${JSON.stringify(hindiUnits)}`);
  assert.equal(buildWordHint('किताब', new Set([0])), 'कि _ _');
  assert.equal(normalizeForComparison('किताब'), 'किताब');
}

async function runLiveLanguageSocketTests() {
  console.log('E2E 1) Testing live Socket.IO word selection, secret isolation & guessing for ALL 7 languages...');
  for (const lang of LANGUAGES) {
    const drawer = await connectClient();
    const guesser = await connectClient();
    try {
      const bankSet = new Set(WORD_BANKS[lang]);

      const created = await emitAck<JoinSuccessPayload>(drawer, SOCKET_EVENTS.ROOM_CREATE, {
        name: `Host_${lang.slice(0, 3)}`,
        settings: { maxPlayers: 4, rounds: 2, drawTime: 30, wordChoices: 3, isPublic: false, language: lang },
      });
      assert.equal(created.ok, true, `${lang}: room create failed`);
      assert.equal(created.data!.state.settings.language, lang);
      const code = created.data!.code;

      const joined = await emitAck<JoinSuccessPayload>(guesser, SOCKET_EVENTS.ROOM_JOIN, {
        code,
        name: `Guess_${lang.slice(0, 3)}`,
      });
      assert.equal(joined.ok, true, `${lang}: guesser join failed`);

      const choicesPromise = waitForEvent<{ choices: string[] }>(drawer, SOCKET_EVENTS.GAME_WORD_CHOICES);
      let guesserLeakedChoices = false;
      guesser.once(SOCKET_EVENTS.GAME_WORD_CHOICES, () => {
        guesserLeakedChoices = true;
      });

      const started = await emitAck(drawer, SOCKET_EVENTS.GAME_START);
      assert.equal(started.ok, true, `${lang}: start failed`);

      const { choices } = await choicesPromise;
      assert.equal(choices.length, 3, `${lang}: expected 3 choices`);
      for (const word of choices) {
        assert.ok(bankSet.has(word), `${lang}: word "${word}" is NOT in ${lang} bank!`);
      }

      await new Promise((r) => setTimeout(r, 80));
      assert.equal(guesserLeakedChoices, false, `${lang}: guesser received private word choices!`);

      const chosenWord = choices[0];
      let guesserLeakedSecret = false;
      guesser.once(SOCKET_EVENTS.GAME_SECRET_WORD, () => {
        guesserLeakedSecret = true;
      });
      const drawStatePromise = new Promise<RoomStateView>((resolve) => {
        const handler = (st: RoomStateView) => {
          if (st.phase === 'DRAWING') {
            guesser.off(SOCKET_EVENTS.ROOM_STATE, handler);
            resolve(st);
          }
        };
        guesser.on(SOCKET_EVENTS.ROOM_STATE, handler);
      });

      const pickRes = await emitAck(drawer, SOCKET_EVENTS.GAME_SELECT_WORD, { word: chosenWord });
      assert.equal(pickRes.ok, true, `${lang}: select word failed`);

      const drawState = await drawStatePromise;
      assert.equal(guesserLeakedSecret, false, `${lang}: guesser received secret word!`);
      assert.ok(drawState.wordHint.includes('_'), `${lang}: hint must contain blanks`);
      assert.equal(
        (drawState as unknown as { secretWord?: string }).secretWord,
        undefined,
        `${lang}: room:state must never expose secretWord`
      );

      // Drawer must be blocked from leaking even unaccented version
      const unaccented = chosenWord.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
      const leakAttempt = await emitAck(drawer, SOCKET_EVENTS.CHAT_SEND, {
        text: lang === 'Hindi' ? chosenWord : unaccented,
      });
      assert.equal(leakAttempt.ok, false, `${lang}: drawer leak must be blocked`);

      // Guesser solves word (using unaccented uppercase/padded form for Latin languages, exact Devanagari for Hindi)
      const guessText =
        lang === 'Hindi'
          ? `  ${chosenWord}  `
          : `  ${chosenWord
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .normalize('NFC')
              .toUpperCase()}  `;

      const turnEndPromise = waitForEvent<{ reason: string; word: string }>(
        drawer,
        SOCKET_EVENTS.GAME_TURN_END
      );
      const guessRes = await emitAck(guesser, SOCKET_EVENTS.CHAT_SEND, { text: guessText });
      assert.equal(guessRes.ok, true, `${lang}: guess send failed`);
      const summary = await turnEndPromise;
      assert.equal(summary.reason, 'all_guessed', `${lang}: guess "${guessText}" did not match "${chosenWord}"`);
      assert.equal(summary.word, chosenWord);

      console.log(`   - ${lang}: PASS (picked "${chosenWord}", masked hint verified, guess matched!)`);
    } finally {
      drawer.disconnect();
      guesser.disconnect();
    }
  }

  console.log('E2E 2) Testing unsupported language fallback on room:create...');
  const c1 = await connectClient();
  try {
    const res = await emitAck<JoinSuccessPayload>(c1, SOCKET_EVENTS.ROOM_CREATE, {
      name: 'FallbackHost',
      settings: { language: 'UnsupportedLang', isPublic: false },
    });
    assert.equal(res.ok, true);
    assert.equal(res.data!.state.settings.language, 'English');
    console.log('   - Unsupported language safely fell back to English');
  } finally {
    c1.disconnect();
  }

  console.log('E2E 3) Testing customWords exclusive mode inside a French room...');
  const d = await connectClient();
  const g = await connectClient();
  try {
    const created = await emitAck<JoinSuccessPayload>(d, SOCKET_EVENTS.ROOM_CREATE, {
      name: 'ChefFR',
      settings: {
        language: 'French',
        customWords: 'baguette, éclair, ratatouille',
        useCustomWordsOnly: true,
        isPublic: false,
      },
    });
    assert.equal(created.ok, true);
    await emitAck(g, SOCKET_EVENTS.ROOM_JOIN, { code: created.data!.code, name: 'Gourmet' });
    const choicesPromise = waitForEvent<{ choices: string[] }>(d, SOCKET_EVENTS.GAME_WORD_CHOICES);
    await emitAck(d, SOCKET_EVENTS.GAME_START);
    const { choices } = await choicesPromise;
    assert.equal(choices.length, 3);
    const allowed = new Set(['baguette', 'éclair', 'ratatouille']);
    assert.ok(
      choices.every((w) => allowed.has(w)),
      `Expected custom words only, got ${JSON.stringify(choices)}`
    );
    console.log('   - French customWords exclusive mode: PASS');
  } finally {
    d.disconnect();
    g.disconnect();
  }
}

async function run() {
  await runUnitChecks();
  await runLiveLanguageSocketTests();
  console.log('ALL MULTI-LANGUAGE UNIT & LIVE SOCKET.IO TESTS PASSED!');
}

run().catch((err) => {
  console.error('MULTI-LANGUAGE TEST FAILED:', err);
  process.exit(1);
});
