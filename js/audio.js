// All sound is synthesised with WebAudio. Nothing is loaded from disk.
//
// Music: an original, procedurally composed easy-listening loop. It plays common
// diatonic chord progressions (I-V-vi-IV and similar, which are building blocks
// of music, not anyone's song) with a soft pad, a bass line and a gentle
// pentatonic melody chosen at random, so it never repeats exactly.
import { G } from './state.js';

let ctx = null, master = null, musicBus = null, sfxBus = null, melodyBus = null;

export function unlockAudio() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.connect(master);
      sfxBus = ctx.createGain(); sfxBus.connect(master);
      // a soft echo on the melody for warmth
      melodyBus = ctx.createGain(); melodyBus.connect(musicBus);
      const delay = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain();
      delay.delayTime.value = 0.375; fb.gain.value = 0.28; wet.gain.value = 0.25;
      melodyBus.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(musicBus);
      applyVolumes();
      startMusic();
    }
    if (ctx.state !== 'running' && !document.hidden) resumeAudio();
  } catch (e) { ctx = null; }
}

export function applyVolumes() {
  if (!ctx) return;
  const s = G.s.settings, t = ctx.currentTime;
  master.gain.setTargetAtTime(s.muted ? 0 : s.master, t, 0.05);
  musicBus.gain.setTargetAtTime(s.music * 0.5, t, 0.05);
  sfxBus.gain.setTargetAtTime(s.sfx, t, 0.05);
}

// Going to the background / coming back: the sound fades out over a quarter of a second, then
// stops; coming back it fades in over most of a second.
let fadeTimer = 0, faded = false;
export function suspendAudio() {
  if (!ctx || faded) return;
  faded = true;
  clearTimeout(fadeTimer);
  const t = ctx.currentTime;
  master.gain.cancelScheduledValues(t);
  master.gain.setValueAtTime(master.gain.value, t);
  master.gain.linearRampToValueAtTime(0, t + 0.25);
  fadeTimer = setTimeout(() => { if (faded) ctx.suspend().catch(() => {}); }, 300);
}
export function resumeAudio() {
  if (!ctx || document.hidden) return;
  clearTimeout(fadeTimer);
  const wasFaded = faded;
  faded = false;
  ctx.resume().then(() => {
    if (!wasFaded) return;
    const t = ctx.currentTime, st = G.s.settings;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(0, t);
    master.gain.linearRampToValueAtTime(st.muted ? 0 : st.master, t + 0.8);
  }).catch(() => { faded = wasFaded; });
}
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) suspendAudio(); else resumeAudio();
});
// Any tap retries a resume, for browsers that refuse to resume without a gesture.
document.addEventListener('pointerdown', () => { if (ctx && (ctx.state !== 'running' || faded)) resumeAudio(); }, true);

// ---------- sound effects ----------
function beep(f0, f1, dur, type = 'square', vol = 0.05, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(sfxBus);
  o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  cluck: () => { beep(520 + Math.random() * 80, 300, 0.07, 'square', 0.04); beep(420, 260, 0.06, 'square', 0.03, 0.08); },
  collect: () => { beep(660, 660, 0.06, 'triangle', 0.06); beep(880, 880, 0.1, 'triangle', 0.06, 0.07); },
  baa: () => { beep(300, 260, 0.35, 'sawtooth', 0.04); beep(320, 240, 0.3, 'square', 0.02, 0.05); },
  crow: () => { beep(500, 900, 0.12, 'sawtooth', 0.04); beep(900, 600, 0.1, 'sawtooth', 0.04, 0.12); beep(700, 1100, 0.25, 'sawtooth', 0.04, 0.24); },
  full: () => beep(140, 100, 0.15, 'sawtooth', 0.04),
  // Rooster Chorus: each coop clucks on its own note (a rising "bwok")
  note: (i) => { const f = [392, 523, 659, 784, 587, 440][i % 6]; beep(f * 1.3, f, 0.2, 'triangle', 0.09); beep(f * 2, f * 2, 0.07, 'square', 0.015, 0.02); },
  golden: () => [988, 1319, 1568].forEach((f, i) => beep(f, f, i === 2 ? 0.3 : 0.08, 'square', 0.05, i * 0.08)),
  buy: () => beep(400, 700, 0.1, 'square', 0.04),
  unlock: () => [392, 523, 659, 784].forEach((f, i) => beep(f, f, 0.2, 'triangle', 0.07, i * 0.12)),
};

// Very quiet background life: birds by day, crickets at night. They play on the effects volume.
export const ambient = {
  bird: () => {
    const f = 2200 + Math.random() * 900, n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) beep(f, f * (1.15 + Math.random() * 0.2), 0.07, 'sine', 0.012, i * (0.09 + Math.random() * 0.04));
  },
  cricket: () => {
    const f = 4200 + Math.random() * 500;
    for (let i = 0; i < 3; i++) beep(f, f, 0.025, 'sine', 0.006, i * 0.06);
  },
};

// ---------- music ----------
const BPM = 76, BEAT = 60 / BPM, EIGHTH = BEAT / 2;
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const PENTA = [0, 2, 4, 7, 9];
const PROGRESSIONS = [[1, 5, 6, 4], [1, 4, 6, 5], [6, 4, 1, 5], [1, 6, 4, 5], [4, 1, 5, 6], [1, 4, 1, 5]];
const KEYS = [53, 55, 57, 60]; // F, G, A, C (MIDI root of the pad octave)
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

let nextTime = 0, step = 0, prog = PROGRESSIONS[0], key = KEYS[0], melIdx = 7, timer = 0;

function chordNotes(degree) {
  const i = degree - 1;
  return [0, 2, 4].map((k) => key + MAJOR[(i + k) % 7] + 12 * Math.floor((i + k) / 7));
}
function voice(type, freq, t, dur, vol, attack, bus) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus);
  o.start(t); o.stop(t + dur + 0.05);
  return o;
}
function pad(notes, t, dur) {
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(musicBus);
  for (const n of notes) { voice('triangle', hz(n), t, dur, 0.045, 0.5, lp); voice('sine', hz(n + 12), t, dur, 0.015, 0.7, lp); }
}
function melodyNote(t, chord) {
  // walk a two-octave pentatonic scale in small steps, landing on chord tones at bar starts
  const scale = [];
  for (let o = 0; o < 3; o++) for (const p of PENTA) scale.push(key + 12 + o * 12 + p);
  const moves = [-2, -1, -1, 0, 1, 1, 2];
  melIdx = Math.max(2, Math.min(scale.length - 3, melIdx + moves[Math.floor(Math.random() * moves.length)]));
  let n = scale[melIdx];
  if (step % 8 === 0) {
    const tones = chord.map((c) => c + 12);
    n = tones.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));
  }
  voice('sine', hz(n), t, 0.9, 0.06, 0.01, melodyBus);
  voice('triangle', hz(n), t, 0.35, 0.025, 0.005, melodyBus);
}

function schedule() {
  if (!ctx || ctx.state !== 'running') return;
  const s = G.s.settings;
  if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
  while (nextTime < ctx.currentTime + 0.4) {
    const bar = Math.floor(step / 8), pos = step % 8;
    if (step % 64 === 0) {
      // every 8 bars, maybe move to a new progression or key
      if (Math.random() < 0.6) prog = PROGRESSIONS[Math.floor(Math.random() * PROGRESSIONS.length)];
      if (Math.random() < 0.25) key = KEYS[Math.floor(Math.random() * KEYS.length)];
    }
    const chord = chordNotes(prog[bar % 4]);
    const audible = !s.muted && s.music > 0;
    if (audible) {
      if (pos === 0) pad(chord, nextTime, BEAT * 4.2);
      if (pos === 0 || pos === 4) voice('sine', hz(chord[0] - 24), nextTime, BEAT * 1.8, 0.11, 0.02, musicBus);
      if (pos === 6 && Math.random() < 0.4) voice('sine', hz(chord[2] - 24), nextTime, BEAT * 0.9, 0.07, 0.02, musicBus);
      // phrases of 4 bars: busier in the 1st and 3rd, sparse in the 2nd and 4th
      const busy = bar % 2 === 0 ? 0.5 : 0.22;
      if (Math.random() < (pos % 2 === 0 ? busy + 0.15 : busy * 0.5)) melodyNote(nextTime, chord);
    }
    nextTime += EIGHTH;
    step++;
  }
}
function startMusic() {
  if (timer) return;
  prog = PROGRESSIONS[Math.floor(Math.random() * PROGRESSIONS.length)];
  key = KEYS[Math.floor(Math.random() * KEYS.length)];
  timer = setInterval(schedule, 100);
}
