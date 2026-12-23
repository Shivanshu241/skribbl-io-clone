import {
  GAME_MODES,
  LANGUAGES,
  WORD_CATEGORIES,
  type GameLanguage,
  type GameMode,
  type WordCategory,
} from '../src/shared/constants';
import {
  MULTILANG_CATEGORY_BANKS,
  MULTILANG_WORD_BANKS,
  type SpecificWordCategory,
} from './wordBanks';

const RAW_ENGLISH_WORD_BANK = [
  // Everyday objects & tools
  'airplane', 'alarm clock', 'anchor', 'backpack', 'balloon', 'bandage', 'basket',
  'battery', 'bicycle', 'binoculars', 'blanket', 'blender', 'bookcase', 'boomerang',
  'bottle', 'bracelet', 'bridge', 'broom', 'bucket', 'compass', 'camera', 'candle',
  'cannon', 'canoe', 'carpet', 'castle', 'chainsaw', 'chair', 'chalkboard', 'chimney',
  'clock', 'coat hanger', 'coin', 'comb', 'couch', 'crown', 'crutch', 'cupcake',
  'curtain', 'diamond', 'dice', 'domino', 'doormat', 'drum', 'dumbbell', 'earrings',
  'elevator', 'envelope', 'eraser', 'eyeglasses', 'fan', 'feather', 'fence', 'firework',
  'flashlight', 'fountain', 'fridge', 'frying pan', 'funnel', 'glasses', 'globe',
  'glove', 'glue', 'guitar', 'hammer', 'hammock', 'handbag', 'harp', 'hat',
  'headphones', 'helicopter', 'helmet', 'hourglass', 'iron', 'jacket', 'jar', 'key',
  'keyboard', 'kite', 'ladder', 'lamp', 'lantern', 'laptop', 'lawnmower', 'lightbulb',
  'lighthouse', 'lipstick', 'lock', 'magnet', 'mailbox', 'map', 'maracas', 'mask',
  'matchstick', 'megaphone', 'microphone', 'microscope', 'microwave', 'mirror', 'mitten',
  'mop', 'motorcycle', 'mug', 'nail polish', 'necklace', 'needle', 'newspaper',
  'notebook', 'oar', 'paintbrush', 'palette', 'parachute', 'passport', 'pen', 'pencil',
  'perfume', 'piano', 'pickle', 'pillow', 'pinwheel', 'pirate ship', 'pitcher',
  'plunger', 'pocket watch', 'popcorn', 'postcard', 'pot', 'present', 'printer',
  'puppet', 'purse', 'puzzle', 'pyramid', 'radio', 'raft', 'railroad', 'rake',
  'remote', 'ribbon', 'ring', 'robot', 'rocket', 'roller skate', 'rope', 'ruler',
  'saddle', 'sailboat', 'satellite', 'saw', 'scale', 'scarf', 'scissors', 'scooter',
  'screwdriver', 'scroll', 'seesaw', 'sewing machine', 'shovel', 'shower', 'skateboard',
  'skeleton', 'sleeping bag', 'slide', 'slipper', 'smartphone', 'snowglobe', 'soap',
  'sock', 'sofa', 'speaker', 'spoon', 'spotlight', 'stamp', 'stapler', 'statue',
  'stethoscope', 'stopwatch', 'stove', 'straw', 'suitcase', 'sunglasses', 'surfboard',
  'swing', 'sword', 'syringe', 'table', 'teapot', 'telescope', 'television', 'tent',
  'thermometer', 'throne', 'ticket', 'toaster', 'toilet', 'toothbrush', 'toothpaste',
  'torch', 'towel', 'tractor', 'traffic light', 'train', 'trampoline', 'treasure chest',
  'triangle', 'tricycle', 'trophy', 'truck', 'trumpet', 'tuba', 'typewriter',
  'umbrella', 'unicycle', 'vacuum', 'vase', 'violin', 'wallet', 'wand', 'watch',
  'watering can', 'wheelbarrow', 'whistle', 'windmill', 'window', 'wrench', 'xylophone',
  'yo-yo', 'zipper',

  // Animals & creatures
  'alligator', 'ant', 'bat', 'bear', 'beaver', 'bee', 'beetle', 'bird', 'butterfly',
  'camel', 'cat', 'caterpillar', 'chameleon', 'cheetah', 'chicken', 'cobra', 'cow',
  'crab', 'crocodile', 'deer', 'dinosaur', 'dog', 'dolphin', 'donkey', 'dragon',
  'dragonfly', 'duck', 'eagle', 'elephant', 'flamingo', 'fox', 'frog', 'giraffe',
  'goat', 'goldfish', 'gorilla', 'hamster', 'hedgehog', 'hippo', 'horse', 'jellyfish',
  'kangaroo', 'koala', 'ladybug', 'lion', 'lizard', 'lobster', 'monkey', 'moose',
  'mosquito', 'mouse', 'narwhal', 'octopus', 'ostrich', 'otter', 'owl', 'panda',
  'parrot', 'peacock', 'pelican', 'penguin', 'pig', 'platypus', 'porcupine', 'rabbit',
  'raccoon', 'reindeer', 'rhino', 'rooster', 'scorpion', 'seahorse', 'seal', 'shark',
  'sheep', 'shrimp', 'skunk', 'sloth', 'snail', 'snake', 'spider', 'squid', 'squirrel',
  'starfish', 'stingray', 'swan', 'tiger', 'tortoise', 'toucan', 'turkey', 'turtle',
  'unicorn', 'walrus', 'whale', 'wolf', 'worm', 'zebra',

  // Food & drink
  'apple', 'avocado', 'bacon', 'bagel', 'banana', 'birthday cake', 'blueberry',
  'bread', 'broccoli', 'burger', 'burrito', 'butter', 'cactus', 'cake', 'candy',
  'carrot', 'cereal', 'cheese', 'cherry', 'chocolate', 'coconut', 'coffee', 'cookie',
  'corn', 'croissant', 'cucumber', 'donut', 'egg', 'eggplant', 'french fries',
  'garlic', 'grapes', 'honey', 'hot dog', 'ice cream', 'jelly', 'kiwi', 'lemon',
  'lollipop', 'mango', 'marshmallow', 'milkshake', 'muffin', 'mushroom', 'noodles',
  'onion', 'orange', 'pancake', 'pasta', 'peach', 'peanut', 'pear', 'pepper', 'pie',
  'pineapple', 'pizza', 'popsicle', 'potato', 'pretzel', 'pumpkin', 'radish',
  'sandwich', 'sausage', 'soda', 'spaghetti', 'steak', 'strawberry', 'sushi', 'taco',
  'tea', 'toast', 'tomato', 'waffle', 'watermelon',

  // Nature, weather & space
  'acorn', 'asteroid', 'bamboo', 'beach', 'bonfire', 'bush', 'camp', 'campfire',
  'canyon', 'cave', 'cliff', 'cloud', 'comet', 'coral', 'crater', 'desert', 'eclipse',
  'flower', 'forest', 'galaxy', 'geyser', 'glacier', 'grass', 'hill', 'hurricane',
  'iceberg', 'island', 'jungle', 'leaf', 'lightning', 'meteor', 'moon', 'mountain',
  'ocean', 'palm tree', 'pinecone', 'planet', 'pond', 'puddle', 'rainbow', 'raindrop',
  'river', 'rock', 'rose', 'sandcastle', 'saturn', 'seaweed', 'shell', 'snowflake',
  'snowman', 'star', 'sun', 'sunflower', 'tornado', 'tree', 'tulip', 'volcano',
  'waterfall', 'wave',

  // People, places & fun
  'astronaut', 'bakery', 'barn', 'basketball', 'bowling', 'boxing', 'campfire',
  'carousel', 'chef', 'circus', 'clown', 'cowboy', 'dentist', 'detective', 'doctor',
  'ferris wheel', 'firefighter', 'fishing', 'football', 'ghost', 'golf', 'hospital',
  'igloo', 'juggler', 'karate', 'king', 'knight', 'library', 'magician', 'mermaid',
  'monster', 'museum', 'ninja', 'nurse', 'painter', 'pirate', 'playground', 'princess',
  'queen', 'roller coaster', 'santa', 'scarecrow', 'school', 'skiing', 'soccer',
  'stadium', 'superhero', 'swimming', 'tennis', 'treehouse', 'vampire', 'viking',
  'wizard', 'zombie', 'zoo',
];

function dedupeWords(words: string[]): string[] {
  return Array.from(
    new Set(
      words
        .map((w) => w.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' '))
        .filter((w) => w.length >= 2)
    )
  );
}

export const WORD_BANK: string[] = dedupeWords(RAW_ENGLISH_WORD_BANK);

const ENGLISH_CATEGORY_BANKS: Record<SpecificWordCategory, string[]> = {
  Objects: dedupeWords(RAW_ENGLISH_WORD_BANK.slice(0, RAW_ENGLISH_WORD_BANK.indexOf('alligator'))),
  Animals: dedupeWords(
    RAW_ENGLISH_WORD_BANK.slice(
      RAW_ENGLISH_WORD_BANK.indexOf('alligator'),
      RAW_ENGLISH_WORD_BANK.indexOf('apple')
    )
  ),
  'Food & Drink': dedupeWords(
    RAW_ENGLISH_WORD_BANK.slice(
      RAW_ENGLISH_WORD_BANK.indexOf('apple'),
      RAW_ENGLISH_WORD_BANK.indexOf('acorn')
    )
  ),
  'Nature & Space': dedupeWords(
    RAW_ENGLISH_WORD_BANK.slice(
      RAW_ENGLISH_WORD_BANK.indexOf('acorn'),
      RAW_ENGLISH_WORD_BANK.indexOf('astronaut')
    )
  ),
  'People & Fun': dedupeWords(
    RAW_ENGLISH_WORD_BANK.slice(RAW_ENGLISH_WORD_BANK.indexOf('astronaut'))
  ),
};

export const WORD_CATEGORY_BANKS: Record<
  GameLanguage,
  Record<SpecificWordCategory, string[]>
> = {
  English: ENGLISH_CATEGORY_BANKS,
  Spanish: {
    Objects: dedupeWords(MULTILANG_CATEGORY_BANKS.Spanish.Objects),
    Animals: dedupeWords(MULTILANG_CATEGORY_BANKS.Spanish.Animals),
    'Food & Drink': dedupeWords(MULTILANG_CATEGORY_BANKS.Spanish['Food & Drink']),
    'Nature & Space': dedupeWords(MULTILANG_CATEGORY_BANKS.Spanish['Nature & Space']),
    'People & Fun': dedupeWords(MULTILANG_CATEGORY_BANKS.Spanish['People & Fun']),
  },
  French: {
    Objects: dedupeWords(MULTILANG_CATEGORY_BANKS.French.Objects),
    Animals: dedupeWords(MULTILANG_CATEGORY_BANKS.French.Animals),
    'Food & Drink': dedupeWords(MULTILANG_CATEGORY_BANKS.French['Food & Drink']),
    'Nature & Space': dedupeWords(MULTILANG_CATEGORY_BANKS.French['Nature & Space']),
    'People & Fun': dedupeWords(MULTILANG_CATEGORY_BANKS.French['People & Fun']),
  },
  German: {
    Objects: dedupeWords(MULTILANG_CATEGORY_BANKS.German.Objects),
    Animals: dedupeWords(MULTILANG_CATEGORY_BANKS.German.Animals),
    'Food & Drink': dedupeWords(MULTILANG_CATEGORY_BANKS.German['Food & Drink']),
    'Nature & Space': dedupeWords(MULTILANG_CATEGORY_BANKS.German['Nature & Space']),
    'People & Fun': dedupeWords(MULTILANG_CATEGORY_BANKS.German['People & Fun']),
  },
  Portuguese: {
    Objects: dedupeWords(MULTILANG_CATEGORY_BANKS.Portuguese.Objects),
    Animals: dedupeWords(MULTILANG_CATEGORY_BANKS.Portuguese.Animals),
    'Food & Drink': dedupeWords(MULTILANG_CATEGORY_BANKS.Portuguese['Food & Drink']),
    'Nature & Space': dedupeWords(MULTILANG_CATEGORY_BANKS.Portuguese['Nature & Space']),
    'People & Fun': dedupeWords(MULTILANG_CATEGORY_BANKS.Portuguese['People & Fun']),
  },
  Italian: {
    Objects: dedupeWords(MULTILANG_CATEGORY_BANKS.Italian.Objects),
    Animals: dedupeWords(MULTILANG_CATEGORY_BANKS.Italian.Animals),
    'Food & Drink': dedupeWords(MULTILANG_CATEGORY_BANKS.Italian['Food & Drink']),
    'Nature & Space': dedupeWords(MULTILANG_CATEGORY_BANKS.Italian['Nature & Space']),
    'People & Fun': dedupeWords(MULTILANG_CATEGORY_BANKS.Italian['People & Fun']),
  },
  Hindi: {
    Objects: dedupeWords(MULTILANG_CATEGORY_BANKS.Hindi.Objects),
    Animals: dedupeWords(MULTILANG_CATEGORY_BANKS.Hindi.Animals),
    'Food & Drink': dedupeWords(MULTILANG_CATEGORY_BANKS.Hindi['Food & Drink']),
    'Nature & Space': dedupeWords(MULTILANG_CATEGORY_BANKS.Hindi['Nature & Space']),
    'People & Fun': dedupeWords(MULTILANG_CATEGORY_BANKS.Hindi['People & Fun']),
  },
};

export const WORD_BANKS: Record<GameLanguage, string[]> = {
  English: WORD_BANK,
  Spanish: dedupeWords(MULTILANG_WORD_BANKS.Spanish),
  French: dedupeWords(MULTILANG_WORD_BANKS.French),
  German: dedupeWords(MULTILANG_WORD_BANKS.German),
  Portuguese: dedupeWords(MULTILANG_WORD_BANKS.Portuguese),
  Italian: dedupeWords(MULTILANG_WORD_BANKS.Italian),
  Hindi: dedupeWords(MULTILANG_WORD_BANKS.Hindi),
};

const VALID_LANGUAGE_MAP = new Map<string, GameLanguage>(
  LANGUAGES.map((lang) => [lang.toLowerCase(), lang])
);

const VALID_CATEGORY_MAP = new Map<string, WordCategory>(
  WORD_CATEGORIES.map((cat) => [cat.toLowerCase(), cat])
);

const VALID_GAME_MODE_MAP = new Map<string, GameMode>(
  GAME_MODES.map((m) => [m.toLowerCase(), m])
);

const DEVANAGARI_RE = /[\u0900-\u097F]/;

const graphemeSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

/**
 * Splits a string into user-perceived grapheme clusters so accented Latin letters
 * and Hindi Devanagari consonant+matra syllables stay intact in hints and counts.
 */
export function splitGraphemes(text: string): string[] {
  const nfc = text.normalize('NFC');
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(nfc), (s) => s.segment);
  }
  return Array.from(nfc);
}

/**
 * Resolves a language name to a supported GameLanguage, safely falling back to English.
 */
export function resolveLanguage(language?: unknown): GameLanguage {
  if (typeof language !== 'string') return 'English';
  const match = VALID_LANGUAGE_MAP.get(language.trim().toLowerCase());
  return match ?? 'English';
}

export function resolveCategory(category?: unknown): WordCategory {
  if (typeof category !== 'string') return 'All';
  return VALID_CATEGORY_MAP.get(category.trim().toLowerCase()) ?? 'All';
}

export function resolveGameMode(mode?: unknown): GameMode {
  if (typeof mode !== 'string') return 'Normal';
  return VALID_GAME_MODE_MAP.get(mode.trim().toLowerCase()) ?? 'Normal';
}

export function getWordBankForLanguage(language?: unknown, category?: unknown): string[] {
  const resolved = resolveLanguage(language);
  const resolvedCat = resolveCategory(category);
  const fullBank = WORD_BANKS[resolved];
  if (resolvedCat === 'All') {
    return Array.isArray(fullBank) && fullBank.length > 0 ? fullBank : WORD_BANK;
  }
  const catBank = WORD_CATEGORY_BANKS[resolved]?.[resolvedCat];
  if (Array.isArray(catBank) && catBank.length > 0) {
    return catBank;
  }
  return Array.isArray(fullBank) && fullBank.length > 0 ? fullBank : WORD_BANK;
}

export function parseCustomWords(raw: string): string[] {
  if (!raw || typeof raw !== 'string') return [];
  return Array.from(
    new Set(
      raw
        .split(',')
        .map((w) =>
          w
            .normalize('NFC')
            .replace(/[\u0000-\u001F\u007F]/g, '')
            .trim()
            .toLowerCase()
            .replace(/\s+/g, ' ')
        )
        .filter((w) => splitGraphemes(w).length >= 2 && w.length <= 48)
    )
  ).slice(0, 200);
}

export function pickWordChoices(
  count: number,
  usedWords: Set<string>,
  customWordsRaw = '',
  useCustomWordsOnly = false,
  language: unknown = 'English',
  category: unknown = 'All',
  gameMode: unknown = 'Normal'
): string[] {
  const safeCount = Math.max(1, Math.min(5, Math.floor(count)));
  const resolvedMode = resolveGameMode(gameMode);
  const languageBank = getWordBankForLanguage(language, category);
  const customList = parseCustomWords(customWordsRaw);

  let sourceBank: string[];
  if (useCustomWordsOnly && customList.length > 0) {
    sourceBank = customList;
  } else if (customList.length > 0) {
    sourceBank = Array.from(new Set([...customList, ...languageBank]));
  } else {
    sourceBank = languageBank;
  }

  // Defensive guard if any category/bank were ever empty
  if (sourceBank.length === 0) {
    sourceBank = getWordBankForLanguage(language, 'All');
  }
  if (sourceBank.length === 0) {
    sourceBank = WORD_BANK;
  }

  if (resolvedMode === 'Combination' && sourceBank.length >= 2) {
    // Prefer single-word parts so combined prompts stay readable and drawable
    const singleWordPool = sourceBank.filter((w) => !w.includes(' '));
    const comboBase = singleWordPool.length >= 4 ? singleWordPool : sourceBank;
    const chosenCombos: string[] = [];
    const localSeen = new Set<string>();
    let attempts = 0;
    while (chosenCombos.length < safeCount && attempts < safeCount * 20) {
      attempts++;
      const a = comboBase[Math.floor(Math.random() * comboBase.length)];
      const b = comboBase[Math.floor(Math.random() * comboBase.length)];
      if (!a || !b || a === b) continue;
      const combined = `${a} ${b}`;
      if (localSeen.has(combined) || usedWords.has(combined)) continue;
      localSeen.add(combined);
      chosenCombos.push(combined);
    }
    if (chosenCombos.length >= safeCount) {
      return chosenCombos;
    }
    if (chosenCombos.length > 0) {
      usedWords.clear();
      return chosenCombos;
    }
  }

  let pool = sourceBank.filter((w) => !usedWords.has(w));
  if (pool.length < safeCount) {
    usedWords.clear();
    pool = [...sourceBank];
  }

  const chosen: string[] = [];
  const temp = [...pool];
  while (chosen.length < safeCount && temp.length > 0) {
    const idx = Math.floor(Math.random() * temp.length);
    const [word] = temp.splice(idx, 1);
    chosen.push(word);
  }
  return chosen;
}

/**
 * Normalizes a guess for display/logging (NFC, trim, lowercase, collapsed spaces).
 */
export function normalizeGuess(input: string): string {
  return input.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Normalizes a string specifically for multi-language guess comparison:
 * - Preserves Devanagari (Hindi) vowel marks/matras exactly so distinct words never collide.
 * - Folds Latin diacritics (e.g., "avión" -> "avion", "café" -> "cafe", "coração" -> "coracao")
 *   so players typing without accent keys can still match accurately.
 */
export function normalizeForComparison(input: string): string {
  const base = normalizeGuess(input);
  if (DEVANAGARI_RE.test(base)) {
    return base;
  }
  return base.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
}

export function matchesGuess(guess: string, secretWord: string): boolean {
  const g = normalizeForComparison(guess);
  const s = normalizeForComparison(secretWord);
  return g.length > 0 && g === s;
}

export function containsSecretWord(message: string, secretWord: string): boolean {
  const m = normalizeForComparison(message);
  const s = normalizeForComparison(secretWord);
  return s.length > 0 && m.includes(s);
}

export function getWordLengthGroups(word: string): number[] {
  return word
    .normalize('NFC')
    .split(' ')
    .filter(Boolean)
    .map((part) => splitGraphemes(part.replace(/-/g, '')).length);
}

/**
 * Formats the masked word hint for guessers using grapheme clusters.
 * Preserves spaces and hyphens so multi-word prompts and Hindi syllables render cleanly.
 */
export function buildWordHint(word: string, revealedIndices: Set<number>): string {
  const units = splitGraphemes(word);
  return units
    .map((unit, idx) => {
      if (unit === ' ') return '   ';
      if (unit === '-') return '-';
      if (!revealedIndices.has(idx)) return '_';
      return DEVANAGARI_RE.test(unit) ? unit : unit.toUpperCase();
    })
    .join(' ');
}

/**
 * Returns grapheme indices eligible for gradual hint reveal (excluding spaces/hyphens).
 */
export function getRevealableIndices(word: string): number[] {
  const units = splitGraphemes(word);
  const indices: number[] = [];
  for (let i = 0; i < units.length; i++) {
    const ch = units[i];
    if (ch !== ' ' && ch !== '-') {
      indices.push(i);
    }
  }
  return indices;
}

/**
 * Computes how many total hints should be revealed during a turn based on grapheme count.
 */
export function getMaxHintCount(word: string): number {
  const letterCount = getRevealableIndices(word).length;
  if (letterCount <= 3) return 1;
  if (letterCount <= 5) return 2;
  if (letterCount <= 8) return 3;
  if (letterCount <= 12) return 4;
  return 5;
}

/**
 * Grapheme-aware optimal string alignment (Damerau-Levenshtein) distance
 * so single typos and adjacent character swaps trigger friendly "You're close!" feedback.
 */
export function levenshteinDistance(a: string, b: string): number {
  const au = splitGraphemes(a);
  const bu = splitGraphemes(b);
  const m = au.length;
  const n = bu.length;
  if (m === n && au.every((ch, i) => ch === bu[i])) return 0;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = au[i - 1] === bu[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && au[i - 1] === bu[j - 2] && au[i - 2] === bu[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

export function isCloseGuess(guess: string, secretWord: string): boolean {
  const ng = normalizeForComparison(guess);
  const ns = normalizeForComparison(secretWord);
  if (!ng || ng === ns) return false;
  const gl = splitGraphemes(ng).length;
  const sl = splitGraphemes(ns).length;
  if (Math.abs(gl - sl) > 2) return false;
  const dist = levenshteinDistance(ng, ns);
  if (sl >= 8) return dist <= 2;
  if (sl >= 4) return dist === 1;
  return false;
}
