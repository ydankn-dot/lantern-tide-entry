// Every sound is synthesised in the browser — no audio files, nothing to load.
// A cast whooshes, a bobber plops, a bite chimes, and a landed fish gets a small arpeggio.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureCtx() {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo, delay = 0) {
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, gain, filterFreq, delay = 0) {
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.8;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  cast() { noise(0.32, 0.12, 1400); },
  plop() { tone(320, 0.16, 'sine', 0.16, 90); noise(0.12, 0.05, 700); },
  nibble() { tone(880, 0.07, 'triangle', 0.05, 660); },
  bite() { tone(1174, 0.14, 'triangle', 0.14); tone(1568, 0.2, 'triangle', 0.12, null, 0.09); },
  hook() { noise(0.14, 0.14, 2200); tone(520, 0.12, 'square', 0.05, 760); },
  reelTick() { tone(1500 + Math.random() * 500, 0.03, 'square', 0.018); },
  surge() { tone(196, 0.3, 'sawtooth', 0.06, 147); },
  snap() { noise(0.2, 0.2, 3200); tone(1400, 0.25, 'sine', 0.1, 300); },
  escape() { tone(392, 0.35, 'triangle', 0.09, 196); },
  splash() { noise(0.4, 0.16, 900); },
  caught(rarity) {
    const base = 523;
    [0, 4, 7, 12].forEach((step, i) =>
      tone(base * Math.pow(2, step / 12), 0.34, 'triangle', 0.11, null, i * 0.09));
    if (rarity >= 4) [16, 19, 24].forEach((step, i) =>
      tone(base * Math.pow(2, step / 12), 0.5, 'sine', 0.09, null, 0.38 + i * 0.11));
  },
  coin() { tone(1568, 0.1, 'square', 0.05); tone(2093, 0.22, 'square', 0.05, null, 0.07); },
  buy() { tone(784, 0.12, 'triangle', 0.1); tone(1046, 0.2, 'triangle', 0.1, null, 0.08); },
  denied() { tone(220, 0.18, 'square', 0.06, 185); },
  goal() { [659, 880, 1318].forEach((f, i) => tone(f, 0.3, 'sine', 0.09, null, i * 0.1)); },
};
