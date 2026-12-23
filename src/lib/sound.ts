let audioCtx: AudioContext | null = null;
let muted = false;

function getContext(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  delay = 0
): void {
  const ctx = getContext();
  if (!ctx) return;

  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function setSoundMuted(value: boolean): void {
  muted = value;
}

export function playWordPickSound(): void {
  playTone(523.25, 0.12, 'triangle', 0.07, 0);
  playTone(659.25, 0.16, 'triangle', 0.07, 0.07);
}

export function playCorrectGuessSound(isSelf = false): void {
  if (isSelf) {
    playTone(523.25, 0.12, 'triangle', 0.09, 0);
    playTone(659.25, 0.12, 'triangle', 0.09, 0.08);
    playTone(783.99, 0.16, 'triangle', 0.09, 0.16);
    playTone(1046.5, 0.28, 'sine', 0.08, 0.24);
  } else {
    playTone(587.33, 0.1, 'sine', 0.05, 0);
    playTone(783.99, 0.16, 'sine', 0.05, 0.08);
  }
}

export function playCloseGuessSound(): void {
  playTone(440, 0.09, 'sine', 0.05, 0);
  playTone(493.88, 0.1, 'sine', 0.04, 0.07);
}

export function playTickSound(urgent = false): void {
  playTone(urgent ? 920 : 680, 0.045, 'square', urgent ? 0.03 : 0.018, 0);
}

export function playRoundEndSound(): void {
  playTone(659.25, 0.14, 'triangle', 0.06, 0);
  playTone(587.33, 0.14, 'triangle', 0.06, 0.1);
  playTone(523.25, 0.24, 'triangle', 0.06, 0.2);
}

export function playGameOverSound(): void {
  playTone(523.25, 0.18, 'triangle', 0.08, 0);
  playTone(659.25, 0.18, 'triangle', 0.08, 0.12);
  playTone(783.99, 0.18, 'triangle', 0.08, 0.24);
  playTone(1046.5, 0.45, 'triangle', 0.09, 0.36);
}
