// audio.js — every sound is synthesised with WebAudio; no audio files, no
// network. The context is created on the first user gesture (browsers demand
// it); until then every call is a safe no-op.

export class SoundBoard {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  // Short filtered-noise burst + low sine thump.
  hit(heavy) {
    if (!this.ensure() || this.muted) return;
    const t = this.ctx.currentTime;
    const dur = heavy ? 0.16 : 0.1;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = heavy ? 900 : 1400;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(heavy ? 0.9 : 0.6, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t);
    const o = this.ctx.createOscillator();
    o.type = 'sine'; o.frequency.setValueAtTime(heavy ? 110 : 160, t);
    o.frequency.exponentialRampToValueAtTime(45, t + dur);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.5, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(og); og.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  block() {
    if (!this.ensure() || this.muted) return;
    const t = this.ctx.currentTime;
    for (const [freq, when] of [[1240, 0], [830, 0.03]]) {
      const o = this.ctx.createOscillator();
      o.type = 'square'; o.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, t + when);
      g.gain.exponentialRampToValueAtTime(0.001, t + when + 0.07);
      o.connect(g); g.connect(this.master);
      o.start(t + when); o.stop(t + when + 0.09);
    }
  }

  // The LV2 super: a rising boom — low sine drop plus a bright noise crash.
  super() {
    if (!this.ensure() || this.muted) return;
    this.hit(true);
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(2400, t + 0.25);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 900;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(f); f.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.32);
  }

  // The pickup chime: two warm pings — food grabbed, round turning.
  pickup() {
    if (!this.ensure() || this.muted) return;
    const t = this.ctx.currentTime;
    for (const [freq, when] of [[1046, 0], [1568, 0.07]]) {
      const o = this.ctx.createOscillator();
      o.type = 'triangle'; o.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, t + when);
      g.gain.exponentialRampToValueAtTime(0.001, t + when + 0.16);
      o.connect(g); g.connect(this.master);
      o.start(t + when); o.stop(t + when + 0.18);
    }
  }

  // The taunt: a short cocky blip, low then high — showing off, out loud.
  taunt() {
    if (!this.ensure() || this.muted) return;
    const t = this.ctx.currentTime;
    for (const [freq, when] of [[392, 0], [523, 0.09], [659, 0.18]]) {
      const o = this.ctx.createOscillator();
      o.type = 'square'; o.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.09, t + when);
      g.gain.exponentialRampToValueAtTime(0.001, t + when + 0.1);
      o.connect(g); g.connect(this.master);
      o.start(t + when); o.stop(t + when + 0.12);
    }
  }

  // LAPAR: a low stomach rumble — two slow sine drops, felt more than heard.
  lapar() {
    if (!this.ensure() || this.muted) return;
    const t = this.ctx.currentTime;
    for (const when of [0, 0.28]) {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(90, t + when);
      o.frequency.exponentialRampToValueAtTime(45, t + when + 0.22);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.35, t + when);
      g.gain.exponentialRampToValueAtTime(0.001, t + when + 0.24);
      o.connect(g); g.connect(this.master);
      o.start(t + when); o.stop(t + when + 0.26);
    }
  }

  // The parry sting: three bright pings climbing a major triad, quick and
  // unmistakable — the sound of a read paying off.
  parry() {
    if (!this.ensure() || this.muted) return;
    const t = this.ctx.currentTime;
    for (const [freq, when] of [[1046, 0], [1318, 0.05], [1760, 0.1]]) {
      const o = this.ctx.createOscillator();
      o.type = 'square'; o.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, t + when);
      g.gain.exponentialRampToValueAtTime(0.001, t + when + 0.12);
      o.connect(g); g.connect(this.master);
      o.start(t + when); o.stop(t + when + 0.14);
    }
  }

  // The throw slam: a low thud as the victim hits the pavement.
  throwSlam() {
    if (!this.ensure() || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.7, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.22);
  }
  // Counter-hit sting: two bright pings, a fifth apart.
  counter() {
    if (!this.ensure() || this.muted) return;
    const t = this.ctx.currentTime;
    for (const [freq, when] of [[1568, 0], [2093, 0.06]]) {
      const o = this.ctx.createOscillator();
      o.type = 'square'; o.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, t + when);
      g.gain.exponentialRampToValueAtTime(0.001, t + when + 0.1);
      o.connect(g); g.connect(this.master);
      o.start(t + when); o.stop(t + when + 0.12);
    }
  }

  whoosh() {
    if (!this.ensure() || this.muted) return;
    const t = this.ctx.currentTime;
    const dur = 0.18;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (i / d.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.setValueAtTime(500, t);
    f.frequency.exponentialRampToValueAtTime(2400, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t);
  }

  bell() {
    if (!this.ensure() || this.muted) return;
    const t = this.ctx.currentTime;
    for (const [freq, gain] of [[880, 0.35], [1318, 0.18], [1760, 0.1]]) {
      const o = this.ctx.createOscillator();
      o.type = 'sine'; o.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + 0.95);
    }
  }

  ko() {
    if (!this.ensure() || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(320, t);
    o.frequency.exponentialRampToValueAtTime(60, t + 0.7);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 1200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
    o.connect(f); f.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.8);
  }

  // A slow pentatonic pluck loop — the night-market busker. Quiet by design.
  startMusic() {
    if (!this.ensure() || this.musicTimer) return;
    const scale = [220, 261.63, 293.66, 329.63, 392, 440];
    const pattern = [0, 2, 4, 3, 1, 2, 5, 4, 0, 2, 3, 4, 2, 1, 0, -1];
    this.musicTimer = setInterval(() => {
      if (this.muted) return;
      const step = pattern[this.musicStep % pattern.length];
      this.musicStep++;
      if (step < 0) return; // rest
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = scale[step];
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.07, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + 0.55);
    }, 340);
  }
}
