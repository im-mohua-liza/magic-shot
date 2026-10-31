// Lightweight synthesized SFX/music using the WebAudio API — no external audio assets
// required, so there's nothing to license or ship. Swap in real files later by pointing
// SOUND_FILES at URLs and branching in play().
class AudioManager {
  constructor() {
    this.ctx = null;
    this.musicOn = true;
    this.sfxOn = true;
    this.musicNodes = null;
  }

  _ensureCtx() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  // Call from a user gesture (first tap) — browsers block audio before that.
  unlock() {
    this._ensureCtx();
  }

  setMusic(on) {
    this.musicOn = on;
    if (!on) this.stopMusic();
    else this.startMusic();
  }

  setSfx(on) {
    this.sfxOn = on;
  }

  _tone({ freq = 440, duration = 0.15, type = 'sine', gain = 0.18, sweepTo = null, delay = 0 }) {
    if (!this.sfxOn) return;
    const ctx = this._ensureCtx();
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (sweepTo) osc.frequency.exponentialRampToValueAtTime(sweepTo, t0 + duration);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  // White noise, made once and reused for splashes, pops and whooshes.
  _noiseBuffer() {
    if (this._noiseBuf) return this._noiseBuf;
    const ctx = this._ensureCtx();
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this._noiseBuf = buf;
    return buf;
  }

  // Filtered noise burst. filter: 'bandpass' | 'highpass' | 'lowpass'.
  _noise({ duration = 0.2, gain = 0.1, filter = 'bandpass', freq = 1200, freqTo = null, q = 1, delay = 0, attack = 0.01 }) {
    if (!this.sfxOn) return;
    const ctx = this._ensureCtx();
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer();
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(freq, t0);
    if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t0 + duration);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(f).connect(g).connect(ctx.destination);
    src.start(t0, Math.random());
    src.stop(t0 + duration + 0.05);
  }

  // Bell-like note: a pure tone plus a quieter bright overtone, long soft tail.
  _bell(freq, delay = 0, gain = 0.1, duration = 0.6) {
    this._tone({ freq, duration, type: 'sine', gain, delay });
    this._tone({ freq: freq * 2.76, duration: duration * 0.5, type: 'sine', gain: gain * 0.35, delay });
  }

  // Glass clink when a bottle is picked up.
  select() {
    this._tone({ freq: 1760, duration: 0.12, type: 'sine', gain: 0.12 });
    this._tone({ freq: 2640, duration: 0.09, type: 'sine', gain: 0.06 });
    this._noise({ duration: 0.18, gain: 0.05, filter: 'bandpass', freq: 900, freqTo: 2600, q: 0.8 });
  }

  // Bottle flies off to pour: soft whoosh.
  whoosh() {
    this._noise({ duration: 0.3, gain: 0.06, filter: 'bandpass', freq: 500, freqTo: 1800, q: 1.2, attack: 0.08 });
  }

  // Liquid pouring: a trickle of filtered noise plus bubbly glugs whose pitch climbs as
  // the bottle fills. fillFrom/fillTo are 0..1 (how full the target is before/after).
  pourStream(durationMs, fillFrom = 0, fillTo = 0.5) {
    if (!this.sfxOn) return;
    const dur = durationMs / 1000;
    this._noise({ duration: dur, gain: 0.07, filter: 'bandpass', freq: 700 + fillFrom * 900, freqTo: 900 + fillTo * 1400, q: 2.5, attack: 0.05 });
    const glugs = Math.max(3, Math.round(dur / 0.085));
    for (let i = 0; i < glugs; i++) {
      const p = i / glugs;
      const fill = fillFrom + (fillTo - fillFrom) * p;
      const base = 260 + fill * 520 + Math.random() * 40;
      this._tone({ freq: base, sweepTo: base * 1.7, duration: 0.06, type: 'sine', gain: 0.07, delay: i * 0.085 + Math.random() * 0.02 });
    }
  }

  // Kept for any old callers: a short pour.
  pour() {
    this.pourStream(450, 0.2, 0.5);
  }

  // A bottle is finished: cork pop, fizz, then a sparkly chime run.
  bottleComplete() {
    this._tone({ freq: 900, sweepTo: 180, duration: 0.09, type: 'sine', gain: 0.18, delay: 0.26 });
    this._noise({ duration: 0.05, gain: 0.12, filter: 'highpass', freq: 2500, delay: 0.26 });
    this._noise({ duration: 0.9, gain: 0.03, filter: 'highpass', freq: 5000, delay: 0.3, attack: 0.1 });
    [1568, 2093, 2637, 3136].forEach((f, i) => this._bell(f, 0.5 + i * 0.07, 0.07, 0.5));
  }

  // Win: party poppers, a bright fanfare, then a held chord.
  fanfare() {
    if (!this.sfxOn) return;
    this._noise({ duration: 0.25, gain: 0.16, filter: 'highpass', freq: 1200 });
    this._noise({ duration: 0.25, gain: 0.12, filter: 'highpass', freq: 1500, delay: 0.08 });
    this._noise({ duration: 1.6, gain: 0.025, filter: 'highpass', freq: 6000, delay: 0.1, attack: 0.2 });
    const ctx = this._ensureCtx();
    const brass = (freq, at, len, gain = 0.07) => {
      const t0 = ctx.currentTime + at;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc2.type = 'square';
      osc.frequency.value = freq;
      osc2.frequency.value = freq * 1.005;
      f.type = 'lowpass';
      f.frequency.setValueAtTime(freq * 2, t0);
      f.frequency.linearRampToValueAtTime(freq * 6, t0 + 0.05);
      f.frequency.linearRampToValueAtTime(freq * 3, t0 + len);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.03);
      g.gain.setValueAtTime(gain, t0 + len * 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
      osc.connect(f);
      osc2.connect(f);
      f.connect(g).connect(ctx.destination);
      osc.start(t0);
      osc2.start(t0);
      osc.stop(t0 + len + 0.05);
      osc2.stop(t0 + len + 0.05);
    };
    // G C E G ... C (held chord)
    [[392, 0.15, 0.12], [523, 0.29, 0.12], [659, 0.43, 0.12], [784, 0.57, 0.24], [659, 0.83, 0.1], [784, 0.95, 0.9]].forEach(([f, at, len]) => brass(f, at, len));
    [523, 659, 1047].forEach((f) => brass(f, 0.95, 0.9, 0.04));
    [2093, 2637, 3136, 4186].forEach((f, i) => this._bell(f, 1.0 + i * 0.06, 0.04, 0.8));
  }

  // One letter of the win title popping in.
  letterPop(i = 0) {
    this._tone({ freq: 500 + i * 45, sweepTo: 900 + i * 45, duration: 0.05, type: 'triangle', gain: 0.06 });
  }

  // Star landing on the win card; each star a step higher.
  starLand(i = 0) {
    const base = [1047, 1319, 1568][i] || 1568;
    this._tone({ freq: 220, sweepTo: 110, duration: 0.14, type: 'sine', gain: 0.14 });
    this._bell(base, 0.02, 0.1, 0.7);
    this._bell(base * 1.5, 0.08, 0.06, 0.6);
    this._noise({ duration: 0.5, gain: 0.03, filter: 'highpass', freq: 6000, delay: 0.04 });
  }

  // Coin counter tick.
  tick() {
    this._tone({ freq: 1500 + Math.random() * 200, duration: 0.035, type: 'square', gain: 0.035 });
  }

  invalid() {
    this._tone({ freq: 160, duration: 0.18, type: 'sawtooth', gain: 0.12 });
    this._tone({ freq: 110, duration: 0.22, type: 'sawtooth', gain: 0.1, delay: 0.05 });
  }

  buttonClick() {
    this._tone({ freq: 700, duration: 0.06, type: 'square', gain: 0.08 });
  }

  hint() {
    this._tone({ freq: 660, duration: 0.12, type: 'sine', gain: 0.14 });
    this._tone({ freq: 880, duration: 0.14, type: 'sine', gain: 0.12, delay: 0.1 });
  }

  levelComplete() {
    this.fanfare();
  }

  star() {
    this._tone({ freq: 900, sweepTo: 1400, duration: 0.16, type: 'sine', gain: 0.13 });
  }

  // A hidden mystery layer flips over and shows its colour.
  reveal() {
    this._tone({ freq: 420, sweepTo: 1260, duration: 0.18, type: 'triangle', gain: 0.09 });
    this._bell(1568, 0.1, 0.07, 0.6);
  }

  // Trophy earned: rising three-note chime.
  trophy() {
    [784, 988, 1319].forEach((f, i) => this._bell(f, i * 0.09, 0.09, 0.8));
  }

  coin() {
    this._tone({ freq: 988, duration: 0.08, type: 'square', gain: 0.1 });
    this._tone({ freq: 1319, duration: 0.1, type: 'square', gain: 0.1, delay: 0.06 });
  }

  startMusic() {
    if (!this.musicOn || this.musicNodes) return;
    const ctx = this._ensureCtx();
    const master = ctx.createGain();
    master.gain.value = 0.035;
    master.connect(ctx.destination);
    const notes = [261.6, 329.6, 392.0, 329.6];
    let step = 0;
    const interval = setInterval(() => {
      if (!this.musicOn) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = notes[step % notes.length];
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 0.4);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.6);
      osc.connect(g).connect(master);
      osc.start();
      osc.stop(ctx.currentTime + 1.7);
      step++;
    }, 1400);
    this.musicNodes = { master, interval };
  }

  stopMusic() {
    if (!this.musicNodes) return;
    clearInterval(this.musicNodes.interval);
    this.musicNodes.master.disconnect();
    this.musicNodes = null;
  }
}

export const audio = new AudioManager();
