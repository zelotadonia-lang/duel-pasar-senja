// effects.js — particles, hit sparks, floating text and screen shake.
// One job: make hits read (criterion 3). The loop owns the lists; render.js
// draws them. All numbers are per-frame; nothing here touches game state.

import { PALETTE, mulberry32 } from './config.js';

export class Effects {
  constructor() {
    this.particles = [];
    this.texts = [];
    this.shakeMag = 0;
    this.shakeT = 0;
    this.hitstopLeft = 0; // frames of hitstop remaining (the method is hitstop())
    this.rng = Math.random;
  }

  reset() {
    this.particles = [];
    this.texts = [];
    this.shakeMag = 0;
    this.shakeT = 0;
    this.hitstopLeft = 0;
  }

  // Deterministic particles for posed screenshot scenes.
  seed(seed) { this.rng = mulberry32(seed); }

  hitSpark(x, y, big) {
    const n = big ? 16 : 10;
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = 2 + this.rng() * (big ? 7 : 5);
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1,
        life: 14 + this.rng() * 10, max: 24,
        size: 2 + this.rng() * (big ? 5 : 3.5),
        color: this.rng() < 0.5 ? PALETTE.spark : PALETTE.sparkHot,
        kind: 'spark',
      });
    }
    // A flat white flash at the contact point.
    this.particles.push({ x, y, vx: 0, vy: 0, life: 4, max: 4, size: big ? 26 : 18, color: '#ffffff', kind: 'flash' });
  }

  blockSpark(x, y) {
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (this.rng() - 0.5) * 2.2;
      const sp = 2 + this.rng() * 4;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 10 + this.rng() * 6, max: 16,
        size: 2 + this.rng() * 2.5, color: '#9fd8ff', kind: 'spark',
      });
    }
  }

  dust(x, y, n = 6) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x: x + (this.rng() - 0.5) * 40, y: y - this.rng() * 4,
        vx: (this.rng() - 0.5) * 2, vy: -0.5 - this.rng(),
        life: 16 + this.rng() * 10, max: 26,
        size: 3 + this.rng() * 4, color: 'rgba(214,196,170,0.5)', kind: 'dust',
      });
    }
  }

  // A parry: a gold ring that blooms at the contact point, then gold sparks.
  parrySpark(x, y) {
    for (let i = 0; i < 14; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = 2 + this.rng() * 6;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1,
        life: 16 + this.rng() * 8, max: 24,
        size: 2 + this.rng() * 4,
        color: this.rng() < 0.6 ? '#ffd166' : '#fff3d6',
        kind: 'spark',
      });
    }
    this.particles.push({ x, y, vx: 0, vy: 0, life: 6, max: 6, size: 34, color: '#ffd166', kind: 'flash' });
  }

  // Coins for a KO in front of the sate cart: gold discs that pop up and
  // rain back down over the loser.
  coinBurst(x, y, n = 12) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x: x + (this.rng() - 0.5) * 60, y,
        vx: (this.rng() - 0.5) * 6, vy: -4 - this.rng() * 5,
        life: 40 + this.rng() * 20, max: 60,
        size: 5 + this.rng() * 3,
        color: '#ffd166',
        kind: 'coin',
      });
    }
  }

  sweat(x, y) {
    for (let i = 0; i < 5; i++) {
      this.particles.push({
        x, y: y - 100, vx: (this.rng() - 0.5) * 4, vy: -2 - this.rng() * 2,
        life: 12, max: 12, size: 2.5, color: '#bfe9ff', kind: 'spark',
      });
    }
  }

  floatText(x, y, text, color) {
    this.texts.push({ x, y, text, color, life: 34, max: 34 });
  }

  shake(mag) { this.shakeMag = Math.max(this.shakeMag, mag); this.shakeT = 10; }
  hitstop(frames) { this.hitstopLeft = Math.max(this.hitstopLeft, frames); }

  update() {
    for (const p of this.particles) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life--;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const t of this.texts) { t.y -= 1.1; t.life--; }
    this.texts = this.texts.filter((t) => t.life > 0);
    if (this.shakeT > 0) this.shakeT--;
    else this.shakeMag = 0;
  }

  // Offset applied to the whole scene while the shake lasts.
  offset() {
    if (this.shakeT <= 0) return { x: 0, y: 0 };
    const m = this.shakeMag * (this.shakeT / 10);
    return { x: (Math.random() - 0.5) * m * 2, y: (Math.random() - 0.5) * m * 2 };
  }
}
