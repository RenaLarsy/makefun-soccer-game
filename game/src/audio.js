// All sound is synthesised with WebAudio: no audio files are shipped.
// A kick is a short filtered thump, the whistle is two tones, and the crowd
// is looped noise whose gain follows the excitement of the stands.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.cheerGain = null;
    this.cheerSource = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.startCrowdBed();
      return true;
    } catch {
      return false;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.ctx) void this.ctx.resume();
    if (this.cheerGain) this.cheerGain.gain.value = muted ? 0 : 0.015;
  }

  // A low bed of crowd noise that swells when the crowd reacts.
  startCrowdBed() {
    const ctx = this.ctx;
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.value = this.muted ? 0 : 0.015;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
    this.cheerSource = source;
    this.cheerGain = gain;
  }

  // excitement 0..1: the crowd bed swells for a few seconds after a goal.
  setExcitement(level) {
    if (!this.cheerGain || !this.ctx) return;
    const target = this.muted ? 0 : 0.015 + level * 0.16;
    this.cheerGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
  }

  blip(frequency, duration, type, volume, slideTo) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.02);
  }

  kick(power = 0.5) {
    // A boot on leather: a low sine thump with a click on top.
    this.blip(150 + power * 60, 0.09, 'sine', 0.5, 60);
    this.blip(900, 0.03, 'square', 0.08);
  }

  whistle(kind = 'short') {
    // Two short blasts for a goal, one long blast for full time.
    const blast = (delay, length) => {
      setTimeout(() => this.blip(2350, length, 'square', 0.12, 2100), delay);
    };
    if (kind === 'goal') {
      blast(0, 0.28);
      blast(340, 0.28);
    } else if (kind === 'fulltime') {
      blast(0, 0.5);
      blast(560, 0.5);
      blast(1120, 0.9);
    } else {
      blast(0, 0.3);
    }
  }

  cheer() {
    // A swell of noise: the crowd going up as the ball crosses the line.
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const length = ctx.sampleRate * 1.4;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 700;
    filter.Q.value = 0.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.5, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.4);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  }
}
