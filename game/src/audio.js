// Synthesised sound effects and a quiet bass pulse, all WebAudio, no audio files.
// The context is created lazily on the first user gesture; every call is safe before
// that (headless runs and the screenshot stager never throw).
let context = null;
let muted = false;
let musicTimer = null;

function ac() {
  if (context) return context;
  try {
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  } catch {
    return null;
  }
  return context;
}

function tone(freq, dur, type, gain, slideTo) {
  const ctx = ac();
  if (!ctx || muted) return;
  try {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch { /* sound is decoration; never break the game */ }
}

function noise(dur, gain, lowpass) {
  const ctx = ac();
  if (!ctx || muted) return;
  try {
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start();
  } catch { /* sound is decoration */ }
}

export const sfx = {
  /** Call once from a user gesture so later sounds are allowed to play. */
  unlock() { ac(); },
  shoot() { tone(880, 0.07, 'square', 0.05, 440); },
  hit() { tone(220, 0.08, 'triangle', 0.09, 110); },
  explode(big) { noise(big ? 0.45 : 0.25, big ? 0.22 : 0.13, big ? 900 : 1600); tone(140, 0.3, 'sawtooth', 0.1, 40); },
  ember() { tone(1320, 0.09, 'sine', 0.08, 1760); },
  pickup() { tone(660, 0.1, 'sine', 0.1, 990); tone(990, 0.14, 'sine', 0.08, 1320); },
  hurt() { tone(160, 0.3, 'sawtooth', 0.16, 50); noise(0.2, 0.12, 700); },
  wave() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.09), i * 90)); },
  achievement() { [784, 988, 1175].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'sine', 0.09), i * 80)); },
  gameOver() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.1), i * 180)); },
  /** A soft bass pulse under play; started once, stopped on mute or game over. */
  startMusic() {
    if (musicTimer || !ac()) return;
    musicTimer = setInterval(() => {
      if (!muted) tone(55, 0.5, 'sine', 0.05, 52);
    }, 500);
  },
  stopMusic() {
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  },
  toggleMute() {
    muted = !muted;
    if (muted) sfx.stopMusic();
    return muted;
  },
  isMuted() { return muted; },
};
