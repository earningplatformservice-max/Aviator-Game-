// Lightweight Web Audio API sound effects synthesizer for realistic tactile game audio.

let audioCtx: AudioContext | null = null;
let muted = false;

function getCtx(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

export function isUltraAudioMuted(): boolean {
  return muted;
}

export function setUltraAudioMuted(next: boolean): void {
  muted = next;
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.08, endFreq?: number, delay = 0): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + dur);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(gain, now + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

export const ultraSfx = {
  click: () => tone(640, 0.055, 'triangle', 0.05, 420),
  spinTick: () => tone(240 + Math.random() * 140, 0.04, 'square', 0.025, 160),
  cardFlip: () => tone(920, 0.06, 'triangle', 0.04, 340),
  diceRattle: () => {
    for (let i = 0; i < 4; i += 1) {
      tone(320 + Math.random() * 380, 0.045, 'triangle', 0.04, 210, i * 0.055);
    }
  },
  pegClack: () => tone(1100 + Math.random() * 200, 0.03, 'triangle', 0.04, 520),
  safeTile: () => {
    tone(523.25, 0.11, 'sine', 0.08, 659.25);
    tone(783.99, 0.16, 'triangle', 0.07, 987.77, 0.06);
  },
  win: () => {
    tone(523.25, 0.18, 'triangle', 0.09);
    tone(659.25, 0.18, 'triangle', 0.09, undefined, 0.09);
    tone(783.99, 0.24, 'triangle', 0.09, undefined, 0.18);
    tone(1046.5, 0.38, 'sine', 0.1, undefined, 0.27);
  },
  bigWin: () => {
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
      tone(f, 0.28, 'triangle', 0.09, undefined, i * 0.075);
    });
  },
  loss: () => {
    tone(260, 0.18, 'sawtooth', 0.055, 130);
    tone(160, 0.24, 'triangle', 0.06, 75, 0.1);
  },
  boom: () => {
    tone(140, 0.35, 'sawtooth', 0.12, 34);
    tone(88, 0.42, 'square', 0.07, 28, 0.04);
  },
  launch: () => tone(190, 0.36, 'sawtooth', 0.05, 580),
  kick: () => tone(150, 0.12, 'triangle', 0.12, 55),
};
