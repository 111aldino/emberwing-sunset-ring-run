// All sound is synthesised live: engine growl that follows the throttle,
// ring chimes that climb with your combo, warnings and a landing fanfare.

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch set by throttle.
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.oscA = ctx.createOscillator(); this.oscA.type = 'sawtooth';
    this.oscB = ctx.createOscillator(); this.oscB.type = 'square';
    this.oscA.frequency.value = 62; this.oscB.frequency.value = 31;
    this.oscA.connect(this.engineFilter); this.oscB.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.oscA.start(); this.oscB.start();
    // Wind: looped noise whose level follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.wind = ctx.createBufferSource();
    this.wind.buffer = buffer; this.wind.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 900;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0.0;
    this.wind.connect(this.windFilter); this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    this.wind.start();
  }

  update(throttle, speedKt, flying) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const rpm = 52 + throttle * 128;
    this.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
    this.oscB.frequency.setTargetAtTime(rpm / 2, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(320 + throttle * 1500, t, 0.1);
    this.engineGain.gain.setTargetAtTime(flying ? 0.05 + throttle * 0.11 : 0.0, t, 0.12);
    this.windGain.gain.setTargetAtTime(flying ? Math.min(0.16, speedKt / 1600) : 0.0, t, 0.15);
    this.windFilter.frequency.setTargetAtTime(600 + speedKt * 4, t, 0.2);
  }

  tone(freq, dur, type = 'sine', gain = 0.22, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  ring(combo) {
    const base = 660 * Math.pow(1.059, Math.min(combo, 12));
    this.tone(base, 0.34, 'sine', 0.26);
    this.tone(base * 1.5, 0.42, 'sine', 0.2, 0.07);
    this.tone(base * 2, 0.5, 'triangle', 0.14, 0.14);
  }

  miss() { this.tone(196, 0.3, 'triangle', 0.18, 0, 147); }
  warning() { this.tone(880, 0.14, 'square', 0.07); this.tone(880, 0.14, 'square', 0.07, 0.18); }
  thud() { this.tone(64, 0.4, 'sine', 0.5, 0, 34); }
  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.24, i * 0.16));
    this.tone(1319, 0.9, 'sine', 0.2, 0.68);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
