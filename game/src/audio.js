// audio.js — every sound is synthesised with WebAudio. No audio files,
// no network, nothing to load.

let ctx = null;
let muted = false;
let fireNodes = null;

export function initAudio() {
  if (ctx) return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    ctx = null;
  }
}

export function resumeAudio() {
  if (ctx && ctx.state === 'suspended') void ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, duration, type, volume, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + duration);
  gain.gain.setValueAtTime(volume || 0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

function noiseBurst(duration, volume, lowpass) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass || 1200;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume || 0.15, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  chop() { noiseBurst(0.09, 0.22, 900); tone(140, 0.08, 'triangle', 0.14, 70); },
  mine() { tone(520, 0.07, 'square', 0.07, 260); noiseBurst(0.06, 0.14, 2400); },
  pickup() { tone(660, 0.09, 'sine', 0.12, 990); },
  eat() { tone(300, 0.12, 'sine', 0.12, 420); tone(500, 0.1, 'sine', 0.08, 700); },
  hurt() { tone(180, 0.22, 'sawtooth', 0.14, 70); },
  swing() { noiseBurst(0.12, 0.08, 1800); },
  craft() { tone(220, 0.12, 'triangle', 0.14, 330); tone(440, 0.16, 'triangle', 0.1, 660); },
  denied() { tone(160, 0.16, 'square', 0.08, 110); },
  wolfDie() { tone(320, 0.3, 'sawtooth', 0.1, 60); },
  boarDie() { tone(240, 0.25, 'square', 0.09, 80); },
  howl() { tone(620, 0.9, 'sine', 0.05, 940); tone(930, 0.7, 'sine', 0.03, 700); },
  build() { noiseBurst(0.18, 0.2, 700); tone(180, 0.18, 'triangle', 0.14, 120); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.12), i * 130)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.1), i * 160)); },
  click() { tone(800, 0.05, 'sine', 0.08); },
};

// A soft crackling loop while the player stands near a lit campfire.
export function setFireCrackle(on) {
  if (!ctx) return;
  if (on && !fireNodes) {
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.value = muted ? 0 : 0.045;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    fireNodes = { src, gain };
  } else if (!on && fireNodes) {
    try { fireNodes.src.stop(); } catch { /* already stopped */ }
    fireNodes = null;
  }
  if (fireNodes) fireNodes.gain.gain.value = muted ? 0 : 0.045;
}
