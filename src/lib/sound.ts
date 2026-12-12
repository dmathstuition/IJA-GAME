// Game-show sound effects, synthesised with WebAudio — no audio files, works offline.
'use client';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let volume = 0.8;

/** 0–1. Applies now if audio is unlocked, otherwise when it is. */
export function setVolume(v: number) {
  volume = Math.max(0, Math.min(1, v));
  if (master) master.gain.value = 0.7 * volume;
}

/** Must be called from a user gesture once (browsers block autoplay). */
export function unlockAudio() {
  if (typeof window === 'undefined') return;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.7 * volume;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

export const audioReady = () => !!ctx && ctx.state === 'running';

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.3, slideTo?: number) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(start: number, dur: number, vol = 0.2, from = 400, to = 4000, q = 1) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + start;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t0);
  f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

export const sfx = {
  whoosh: () => noise(0, 0.55, 0.25, 300, 5000, 0.8),
  tick: () => tone(1250, 0, 0.06, 'square', 0.08),
  tickUrgent: () => (tone(1600, 0, 0.07, 'square', 0.12), tone(800, 0.08, 0.05, 'square', 0.06)),
  buzz: () => {
    tone(155, 0, 0.6, 'sawtooth', 0.32);
    tone(163, 0, 0.6, 'square', 0.18);
  },
  correct: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.35, 'triangle', 0.3)),
  wrong: () => {
    tone(330, 0, 0.32, 'sawtooth', 0.25, 220);
    tone(220, 0.3, 0.5, 'sawtooth', 0.25, 110);
  },
  reveal: () => {
    [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.05, 0.5, 'sine', 0.12));
    noise(0, 0.6, 0.06, 2000, 9000, 2);
  },
  points: () => (tone(988, 0, 0.1, 'square', 0.12), tone(1319, 0.08, 0.25, 'square', 0.12)),
  timeUp: () => {
    tone(440, 0, 0.9, 'sawtooth', 0.22);
    tone(554, 0, 0.9, 'sawtooth', 0.16);
    tone(659, 0, 0.9, 'sawtooth', 0.12);
  },
  bonus: () => {
    noise(0, 0.45, 0.16, 400, 6000, 0.9);
    [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.12 + i * 0.07, 0.3, 'square', 0.1));
    tone(1319, 0.45, 0.6, 'triangle', 0.18, 1760);
  },
  sting: () => {
    noise(0, 0.4, 0.2, 200, 3000, 0.7);
    [392, 523, 659].forEach((f) => tone(f, 0.18, 0.9, 'sawtooth', 0.12));
    tone(98, 0.18, 0.9, 'triangle', 0.35);
  },
  drumroll: (secs = 2.2) => {
    for (let t = 0; t < secs; t += 0.045) noise(t, 0.06, 0.05 + (t / secs) * 0.15, 150, 900, 0.6);
  },
  fanfare: () => {
    const seq: [number, number, number][] = [
      [523, 0, 0.18],
      [523, 0.2, 0.18],
      [523, 0.4, 0.18],
      [659, 0.6, 0.5],
      [587, 1.15, 0.25],
      [659, 1.4, 0.25],
      [784, 1.65, 1.2],
    ];
    seq.forEach(([f, s, d]) => (tone(f, s, d, 'sawtooth', 0.16), tone(f / 2, s, d, 'triangle', 0.2)));
    noise(1.65, 1.4, 0.12, 3000, 9000, 1.5);
  },
};
