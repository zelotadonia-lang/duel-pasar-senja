// fighters.js — one Fighter: its state machine, physics and move execution.
// States: idle, walk, jump, block, jab, kick, special, hit, blockstun, ko, win.
// The fighter knows its own frame counters; combat.js decides when a hit lands.

import { GROUND_Y, STAGE_LEFT, STAGE_RIGHT, GRAVITY, MOVES, METER, clamp } from './config.js';

export class Fighter {
  constructor(def, side, x) {
    this.def = def;            // FIGHTERS.sate or FIGHTERS.bakso
    this.side = side;          // 'p1' | 'p2'
    this.x = x;                // centre x on the stage
    this.y = GROUND_Y;         // feet y
    this.vx = 0;
    this.vy = 0;
    this.facing = side === 'p1' ? 1 : -1; // p1 looks right, p2 looks left
    this.state = 'idle';
    this.stateFrame = 0;       // frames spent in the current state
    this.move = null;          // 'jab' | 'kick' | 'special' while attacking
    this.moveHitDone = false;  // an attack lands at most once
    this.hp = 100;
    this.ghostHp = 100;    // the white damage-ghost bar chases hp in main.js
    this.meter = 0;
    this.roundsWon = 0;
    this.onGround = true;
    this.walkCycle = 0;        // leg-swing phase for the walk pose
    this.cpu = false;          // attract-mode AI drives this fighter
    this.lastInputAt = 0;      // ms of the last human key for this side
  }

  get w() { return this.def.width; }
  get h() { return this.def.height; }
  get busy() { return ['jab', 'kick', 'special', 'hit', 'blockstun', 'ko'].includes(this.state); }

  reset(x) {
    this.x = x; this.y = GROUND_Y; this.vx = 0; this.vy = 0;
    this.facing = this.side === 'p1' ? 1 : -1;
    this.state = 'idle'; this.stateFrame = 0; this.move = null;
    this.hp = 100; this.ghostHp = 100; this.meter = 0; this.onGround = true;
  }

  fullReset(x) { this.reset(x); this.roundsWon = 0; }

  // Hurtbox: the body the opponent's attacks test against.
  hurtbox() {
    const h = this.state === 'ko' ? 34 : this.h;
    const top = this.state === 'ko' ? this.y - 34 : this.y - this.h;
    return { x: this.x - this.w / 2, y: top, w: this.w, h };
  }

  // Attack box while a move is in its active frames, else null.
  attackBox() {
    if (!this.move) return null;
    const m = MOVES[this.move];
    const start = m.startup, end = m.startup + m.active;
    if (this.stateFrame < start || this.stateFrame >= end) return null;
    if (this.move === 'special') return null; // the projectile carries the hit
    const reach = m.range;
    const x0 = this.facing === 1 ? this.x + this.w / 2 - 6 : this.x - this.w / 2 - reach + 6;
    const yTop = this.y - (this.move === 'kick' ? 62 : 96);
    return { x: x0, y: yTop, w: reach, h: m.height };
  }

  startMove(name) {
    if (this.busy || !this.onGround) return false;
    if (name === 'special' && this.meter < METER.specialCost) return false;
    if (name === 'special') this.meter -= METER.specialCost;
    this.move = name;
    this.state = name;
    this.stateFrame = 0;
    this.moveHitDone = false;
    this.vx = 0;
    return true;
  }

  takeHit(dmg, kb, stun, blocked, opts = {}) {
    if (this.state === 'ko') return;
    if (blocked) {
      this.hp = Math.max(0, this.hp - 1); // chip damage only
      this.meter = Math.min(METER.max, this.meter + METER.onBlock);
      this.state = 'blockstun';
      this.stateFrame = 0;
      this.vx = this.facing * -kb * 0.4;
    } else {
      this.hp = Math.max(0, this.hp - dmg);
      this.meter = Math.min(METER.max, this.meter + METER.onHitTaken);
      this.state = 'hit';
      this.stateFrame = 0;
      this.vx = this.facing * -kb;
      if (this.hp <= 0) this.state = 'ko';
    }
    if (opts.clearMove) { this.move = null; }
  }

  gainMeter(n) { this.meter = Math.min(METER.max, this.meter + n); }

  // One logic frame. `inp` is readPlayer(side) or an AI decision of the same shape.
  update(inp, foe) {
    this.stateFrame++;
    this.facing = foe.x >= this.x ? 1 : -1;

    switch (this.state) {
      case 'ko':
        this.vx *= 0.8;
        break;
      case 'hit':
        if (this.stateFrame >= 15) { this.state = 'idle'; this.stateFrame = 0; }
        break;
      case 'blockstun':
        if (this.stateFrame >= 10) { this.state = 'idle'; this.stateFrame = 0; }
        break;
      case 'jab':
      case 'kick':
      case 'special': {
        const m = MOVES[this.move];
        const total = m.startup + m.active + m.recovery;
        if (this.stateFrame >= total) {
          this.state = 'idle'; this.stateFrame = 0; this.move = null;
        }
        break;
      }
      case 'win':
        break;
      default: {
        // idle / walk / jump / block — the player is in control.
        if (!this.onGround) {
          this.state = 'jump';
        } else if (inp.block) {
          this.state = 'block';
          this.vx = 0;
        } else if (inp.left || inp.right) {
          this.state = 'walk';
          const dir = inp.left ? -1 : 1;
          this.vx = dir * this.def.walkSpeed;
          this.walkCycle += 0.35;
        } else {
          this.state = 'idle';
          this.vx = 0;
        }
        if (inp.jump && this.onGround && !inp.block) {
          this.vy = -14.5;
          this.onGround = false;
          this.state = 'jump';
        }
        if (this.onGround) {
          if (inp.jab) this.startMove('jab');
          else if (inp.kick) this.startMove('kick');
          else if (inp.special) this.startMove('special');
        }
        break;
      }
    }

    // Gravity + ground.
    if (!this.onGround || this.vy !== 0) {
      this.vy += GRAVITY;
      this.y += this.vy;
      if (this.y >= GROUND_Y) { this.y = GROUND_Y; this.vy = 0; this.onGround = true; if (this.state === 'jump') { this.state = 'idle'; this.stateFrame = 0; } }
    }
    // Walk / knockback drift.
    this.x += this.vx;
    if (this.state === 'hit' || this.state === 'blockstun' || this.state === 'ko') this.vx *= 0.86;
    this.x = clamp(this.x, STAGE_LEFT, STAGE_RIGHT);
  }

  // Keep the two bodies from passing through each other.
  separateFrom(foe) {
    if (this.state === 'ko' || foe.state === 'ko') return;
    const minGap = (this.w + foe.w) / 2 - 6;
    const dx = foe.x - this.x;
    if (Math.abs(dx) < minGap && Math.abs(this.y - foe.y) < 80) {
      const push = (minGap - Math.abs(dx)) / 2;
      const dir = dx >= 0 ? 1 : -1;
      this.x = clamp(this.x - dir * push, STAGE_LEFT, STAGE_RIGHT);
      foe.x = clamp(foe.x + dir * push, STAGE_LEFT, STAGE_RIGHT);
    }
  }
}
