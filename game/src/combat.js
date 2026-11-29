// combat.js — resolves attacks: hitboxes vs hurtboxes, blocking, projectiles,
// meter gains, hitstop and knockback. Pure resolution; it owns no drawing and
// no input. main.js calls resolve() once per logic frame during the fight.

import { MOVES, METER, PROJECTILE } from './config.js';

export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class Combat {
  constructor(fx, audio) {
    this.fx = fx;       // effects.js Effects instance
    this.audio = audio; // audio.js sound board
    this.projectiles = [];
  }

  reset() { this.projectiles = []; }

  // Fire the special's projectile at the end of its startup.
  maybeFireSpecial(att, foe) {
    if (att.move !== 'special' || att.stateFrame !== MOVES.special.startup) return;
    const spec = PROJECTILE[att.def.id];
    this.projectiles.push({
      owner: att.side,
      x: att.x + att.facing * (att.w / 2 + 24),
      y: att.y - 84,
      vx: att.facing * spec.speed,
      w: spec.w, h: spec.h,
      dmg: spec.dmg, kb: spec.kb, hitstun: spec.hitstun,
      color: spec.color, kind: att.def.id, spin: 0,
    });
    this.audio.whoosh();
  }

  // Called with (attacker, defender) for both pairings each frame.
  resolvePair(att, def, defBlocking) {
    const box = att.attackBox();
    if (box && !att.moveHitDone && def.state !== 'ko') {
      if (boxesOverlap(box, def.hurtbox())) {
        att.moveHitDone = true;
        const m = MOVES[att.move];
        const blocked = defBlocking && def.onGround;
        this.applyHit(att, def, m.dmg, m.kb, m.hitstun, blocked, box);
      }
    }
    // Projectiles owned by att, tested against def.
    for (const p of this.projectiles) {
      if (p.owner !== att.side || p.done) continue;
      const pb = { x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h };
      if (def.state !== 'ko' && boxesOverlap(pb, def.hurtbox())) {
        p.done = true;
        const blocked = defBlocking && def.onGround;
        const cx = p.x, cy = p.y;
        this.applyHit(att, def, p.dmg, p.kb, p.hitstun, blocked, { x: cx - 10, y: cy - 10, w: 20, h: 20 });
      }
    }
  }

  applyHit(att, def, dmg, kb, stun, blocked, box) {
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    if (blocked) {
      def.takeHit(dmg, kb, stun, true);
      this.fx.blockSpark(cx, cy);
      this.fx.hitstop(2);
      this.audio.block();
      this.fx.floatText(cx, cy - 30, 'TAHAN', '#9fd8ff');
    } else {
      def.takeHit(dmg, kb, stun, false);
      att.gainMeter(METER.onHitDealt);
      this.fx.hitSpark(cx, cy, dmg >= 9);
      this.fx.hitstop(dmg >= 9 ? 4 : 3);
      this.fx.shake(dmg >= 9 ? 7 : 4);
      this.fx.floatText(cx, cy - 34, `-${dmg}`, '#ffe66d');
      this.audio.hit(dmg >= 9);
    }
  }

  updateProjectiles() {
    for (const p of this.projectiles) {
      p.x += p.vx;
      p.spin += 0.3;
      if (p.x < 40 || p.x > 1240) p.done = true;
    }
    this.projectiles = this.projectiles.filter((p) => !p.done);
  }
}
