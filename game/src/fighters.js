// fighters.js — one Fighter: its state machine, physics and move execution.
// States: idle, walk, jump, block, jab, kick, special, super, throw,
// airkick, hit, blockstun, stagger, thrown, ko, win.
// The fighter knows its own frame counters; combat.js decides when a hit lands.
// It also tracks its combo chain (hits landed in a row) for the HUD.

import { GROUND_Y, STAGE_LEFT, STAGE_RIGHT, GRAVITY, JUMP_VEL, METER, LAPAR, moveFor, clamp } from './config.js';
import { airKickBox } from './jump.js';
import { THROW } from './throws.js';

export class Fighter {
  constructor(def, side, x) {
    this.def = def;            // FIGHTERS.sate | FIGHTERS.bakso | FIGHTERS.esteh
    this.side = side;          // 'p1' | 'p2'
    this.x = x;                // centre x on the stage
    this.y = GROUND_Y;         // feet y
    this.vx = 0;
    this.vy = 0;
    this.facing = side === 'p1' ? 1 : -1; // p1 looks right, p2 looks left
    this.state = 'idle';
    this.stateFrame = 0;       // frames spent in the current state
    this.move = null;          // 'jab' | 'kick' | 'special' | 'super' while attacking
    this.moveHitDone = false;  // an attack lands at most once
    this.hp = 100;
    this.ghostHp = 100;    // the white damage-ghost bar chases hp in main.js
    this.meter = 0;
    this.roundsWon = 0;
    this.onGround = true;
    this.walkCycle = 0;        // leg-swing phase for the walk pose
    this.cpu = false;          // attract-mode AI drives this fighter
    this.lastInputAt = 0;      // ms of the last human key for this side
    this.combo = 0;            // chained hits landed in a row (reset on whiff/timeout)
    this.comboTimer = 0;       // frames left to keep the chain alive
    this.stunFrames = 0;       // hit/block stun length of the hit just taken
    this.superUsed = false;    // the LV2 super fires once per round
    this.slippery = false;     // round 3 rain: the floor slides
    this.cpuCd = 0;            // AI reaction cooldown, frames
    this.parryFrames = 0;      // frames left in which a hit would parry
    this.throwTapLeft = 0;     // frames left in which a throw tap can tech
    this.tauntReward = false;  // a finished taunt banks meter (main.js pays it)
    this.hungryNotified = false; // the hunger rumble has sounded this round
  }

  get w() { return this.def.width; }
  get h() { return this.def.height; }
  // LAPAR: at 25 HP or less the fighter is hungry — hits deal more and
  // meter comes faster. The getter is live, so the boost starts the frame
  // the health bar crosses the line.
  get hungry() { return this.hp <= LAPAR.hpAtMost && this.hp > 0; }
  get busy() { return ['jab', 'kick', 'special', 'super', 'throw', 'airkick', 'taunt', 'hit', 'blockstun', 'stagger', 'thrown', 'ko'].includes(this.state); }

  // This fighter's own move numbers (its overrides win over the base table).
  moveData(name) { return moveFor(this.def, name); }

  // True while the fighter is still winding up an attack — the window a
  // counter-hit punishes (combat.js checks this on the defender).
  inStartup() {
    if (!['jab', 'kick', 'special', 'super', 'throw', 'airkick'].includes(this.state)) return false;
    return this.stateFrame < this.moveData(this.state).startup;
  }

  // True while an attack is in its recovery frames — the window the CPU
  // punishes with a whiff punish (main.js checks this on the foe).
  inRecovery() {
    if (!['jab', 'kick', 'special', 'super', 'throw', 'airkick'].includes(this.state)) return false;
    const m = this.moveData(this.state);
    return this.stateFrame >= m.startup + m.active;
  }

  reset(x) {
    this.x = x; this.y = GROUND_Y; this.vx = 0; this.vy = 0;
    this.facing = this.side === 'p1' ? 1 : -1;
    this.state = 'idle'; this.stateFrame = 0; this.move = null;
    this.hp = 100; this.ghostHp = 100; this.meter = 0; this.onGround = true;
    this.combo = 0; this.comboTimer = 0; this.superUsed = false;
    this.parryFrames = 0; this.throwTapLeft = 0;
    this.tauntReward = false; this.hungryNotified = false;
  }

  fullReset(x) { this.reset(x); this.roundsWon = 0; }

  // Hurtbox: the body the opponent's attacks test against.
  hurtbox() {
    const h = this.state === 'ko' ? 34 : this.h;
    const top = this.state === 'ko' ? this.y - 34 : this.y - this.h;
    return { x: this.x - this.w / 2, y: top, w: this.w, h };
  }

  // Attack box while a move is in its active frames, else null. The air
  // kick's box hangs below the feet and forward of the body (jump.js); the
  // throw has no box — combat.js resolves the grab directly.
  attackBox() {
    if (!this.move) return null;
    if (this.move === 'airkick') {
      const m = this.moveData('airkick');
      if (this.stateFrame < m.startup || this.stateFrame >= m.startup + m.active) return null;
      return airKickBox(this);
    }
    const m = this.moveData(this.move);
    const start = m.startup, end = m.startup + m.active;
    if (this.stateFrame < start || this.stateFrame >= end) return null;
    if (this.move === 'special' || this.move === 'super' || this.move === 'throw') return null; // the projectile carries the hit; the throw is resolved by hand
    const reach = m.range;
    const x0 = this.facing === 1 ? this.x + this.w / 2 - 6 : this.x - this.w / 2 - reach + 6;
    const yTop = this.y - (this.move === 'kick' ? 62 : 96);
    return { x: x0, y: yTop, w: reach, h: m.height };
  }

  // Pressing the special key at a full two-stage meter fires the LV2 super
  // instead (once per round); at one bar it fires the LV1 special.
  startMove(name) {
    if (this.busy || !this.onGround) return false;
    if (name === 'special') {
      if (this.meter >= METER.superCost && !this.superUsed) {
        name = 'super';
        this.meter -= METER.superCost;
        this.superUsed = true;
      } else if (this.meter >= METER.specialCost) {
        this.meter -= METER.specialCost;
      } else {
        return false;
      }
    }
    this.move = name;
    this.state = name;
    this.stateFrame = 0;
    this.moveHitDone = false;
    this.vx = 0;
    return true;
  }

  // The taunt: 40 frames standing open, hands on hips. Finish it and the
  // crowd pays you +40 meter; get hit mid-taunt and you paid for nothing.
  startTaunt() {
    if (this.busy || !this.onGround) return false;
    this.move = null;
    this.state = 'taunt';
    this.stateFrame = 0;
    this.vx = 0;
    return true;
  }

  // The jump kick: only from the air, only once per jump. It keeps its
  // forward momentum so a jump-in can cross up over the foe.
  startAirKick() {
    if (this.state !== 'jump' || this.move) return false;
    this.move = 'airkick';
    this.state = 'airkick';
    this.stateFrame = 0;
    this.moveHitDone = false;
    return true;
  }

  // Grabbed and slammed: unblockable damage, popped off the pavement, down
  // for 22 frames. A KO here is still a KO — main.js reads the hp.
  takeThrow(dmg, dir) {
    if (this.state === 'ko') return;
    this.hp = Math.max(0, this.hp - dmg);
    this.move = null;
    this.combo = 0; this.comboTimer = 0;
    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateFrame = 0;
      return;
    }
    this.state = 'thrown';
    this.stateFrame = 0;
    this.stunFrames = THROW.stunFrames;
    this.vy = THROW.launchVy;
    this.vx = dir * 6;
    this.onGround = false;
  }

  takeHit(dmg, kb, stun, blocked, opts = {}) {
    if (this.state === 'ko') return;
    if (blocked) {
      this.hp = Math.max(0, this.hp - (opts.chip ?? 1)); // chip damage only
      this.meter = Math.min(METER.max, this.meter + METER.onBlock);
      this.state = 'blockstun';
      this.stateFrame = 0;
      this.stunFrames = 10;
      this.vx = this.facing * -kb * 0.4;
    } else {
      this.hp = Math.max(0, this.hp - dmg);
      // A hungry fighter banks meter faster even for taking a hit — the
      // comeback feeds on the beating, not just on landing one.
      this.meter = Math.min(METER.max, this.meter + Math.round(METER.onHitTaken * (this.hungry ? LAPAR.meterMult : 1)));
      this.state = 'hit';
      this.stateFrame = 0;
      this.stunFrames = stun;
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
    if (this.comboTimer > 0) { this.comboTimer--; if (this.comboTimer === 0) this.combo = 0; }
    if (this.cpuCd > 0) this.cpuCd--;
    // The parry window and the throw-tech window both tick down each frame.
    if (this.parryFrames > 0) this.parryFrames--;
    if (this.throwTapLeft > 0) this.throwTapLeft--;

    switch (this.state) {
      case 'ko':
        this.vx *= this.slippery ? 0.97 : 0.8;
        break;
      case 'hit':
        if (this.stateFrame >= this.stunFrames) { this.state = 'idle'; this.stateFrame = 0; }
        break;
      case 'blockstun':
        if (this.stateFrame >= this.stunFrames) { this.state = 'idle'; this.stateFrame = 0; }
        break;
      case 'stagger':
        // Parried: dazed for 20 frames, unable to act, standing on the spot.
        if (this.stateFrame >= this.stunFrames) { this.state = 'idle'; this.stateFrame = 0; }
        break;
      case 'thrown':
        // Slammed: down until the stun runs out and the feet touch the floor.
        if (this.stateFrame >= this.stunFrames && this.onGround) { this.state = 'idle'; this.stateFrame = 0; }
        break;
      case 'taunt':
        // Open for the full 40 frames; finishing it banks meter (main.js
        // pays the reward when it sees the flag). A hit interrupts it —
        // takeHit moves the state away and the flag never rises.
        if (this.stateFrame >= LAPAR.tauntFrames) {
          this.state = 'idle'; this.stateFrame = 0;
          this.tauntReward = true;
        }
        break;
      case 'airkick': {
        // The boot stays out while the fighter is up; landing ends it.
        const m = this.moveData('airkick');
        if (this.stateFrame >= m.startup + m.active || this.onGround) {
          this.state = 'idle'; this.stateFrame = 0; this.move = null;
        }
        break;
      }
      case 'jab':
      case 'kick':
      case 'special':
      case 'super':
      case 'throw': {
        const m = this.moveData(this.move);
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
          // Air steering: a little drift while jumping, for the cross-up.
          if (inp.left) this.vx = -this.def.walkSpeed * 0.8;
          else if (inp.right) this.vx = this.def.walkSpeed * 0.8;
          if (inp.kick) this.startAirKick();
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
          // Round-3 rain: the wet floor keeps the fighter sliding a little.
          this.vx *= this.slippery ? 0.9 : 0;
        }
        if (inp.jump && this.onGround && !inp.block) {
          this.vy = JUMP_VEL;
          this.onGround = false;
          this.state = 'jump';
        }
        if (this.onGround) {
          // A fresh block tap arms the 6-frame parry window; a fresh throw
          // tap arms the tech window and, up close, starts a throw.
          if (inp.blockTap) this.parryFrames = 6;
          if (inp.taunt) this.startTaunt();
          else if (inp.throw) {
            this.throwTapLeft = 6;
            this.startMove('throw');
          } else if (inp.jab) this.startMove('jab');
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
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y; this.vy = 0; this.onGround = true;
        if (this.state === 'jump' || this.state === 'airkick') { this.state = 'idle'; this.stateFrame = 0; this.move = null; }
      }
    }
    // Walk / knockback drift.
    this.x += this.vx;
    if (this.state === 'hit' || this.state === 'blockstun' || this.state === 'ko' || this.state === 'thrown') this.vx *= this.slippery ? 0.97 : 0.86;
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
