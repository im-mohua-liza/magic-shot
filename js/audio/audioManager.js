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

  select() {
    this._tone({ freq: 520, duration: 0.09, type: 'triangle', gain: 0.15 });
  }

  pour() {
    this._tone({ freq: 300, sweepTo: 480, duration: 0.28, type: 'sine', gain: 0.12 });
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
    [523, 659, 784, 1047].forEach((f, i) => this._tone({ freq: f, duration: 0.22, type: 'sine', gain: 0.16, delay: i * 0.09 }));
  }

  star() {
    this._tone({ freq: 900, sweepTo: 1400, duration: 0.16, type: 'sine', gain: 0.13 });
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
