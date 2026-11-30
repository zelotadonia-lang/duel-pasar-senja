// combat.js — resolves attacks: hitboxes vs hurtboxes, blocking, projectiles,
// combos and counter-hits, meter gains, hitstop and knockback. Pure
// resolution; it owns no drawing and no input. main.js calls resolvePair()
// once per logic frame during the fight, for both pairings.
//
// Combo rule: a hit that lands while the defender is still reeling, or
// within 40 frames of the attacker's last landed hit, extends the chain —
// each chained hit deals a little less (x0.92 per link, floor x0.5), so the
// reward is the chain itself and the meter it builds. A hit that lands while
// the defender is still winding up an attack is a counter-hit: +50% damage
// and a louder flash, so reading the opponent pays.

import { METER, LAPAR, PROJECTILE, SUPER_PROJECTILE } from './config.js';
import { tryParry } from './parry.js';
import { tryThrow } from './throws.js';

export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

const COMBO_WINDOW = 40;   // frames to keep a chain alive after a landed hit
const COUNTER_BONUS = 1.5; // counter-hit damage multiplier
const COMBO_DECAY = 0.92;  // damage multiplier per extra chain link

export class Combat {
  constructor(fx, audio) {
    this.fx = fx;       // effects.js Effects instance
    this.audio = audio; // audio.js sound board
    this.projectiles = [];
  }

  reset() { this.projectiles = []; }

  // Fire the special's (or the super's) projectile at the end of its startup.
  maybeFireSpecial(att, foe) {
    if ((att.move !== 'special' && att.move !== 'super') || att.stateFrame !== att.moveData(att.move).startup) return;
    const isSuper = att.move === 'super';
    const spec = isSuper ? SUPER_PROJECTILE[att.def.id] : PROJECTILE[att.def.id];
    this.projectiles.push({
      owner: att.side,
      x: att.x + att.facing * (att.w / 2 + 24),
      y: att.y - 84,
      vx: att.facing * spec.speed,
      w: spec.w, h: spec.h,
      dmg: spec.dmg, kb: spec.kb, hitstun: spec.hitstun,
      color: spec.color, kind: (isSuper ? 'super-' : '') + att.def.id,
      spin: 0, isSuper,
      chip: isSuper ? 3 : 0,
    });
    if (isSuper) {
      this.fx.hitSpark(att.x + att.facing * 60, att.y - 84, true);
      this.fx.shake(8);
      this.fx.floatText(att.x, att.y - 150, `${att.def.superName}!`, '#ff5d8f');
      this.audio.super();
    } else {
      this.audio.whoosh();
    }
  }

  // Called with (attacker, defender) for both pairings each frame.
  resolvePair(att, def, defBlocking) {
    // The throw: no hitbox, resolved by hand in its active frames. It
    // beats a block outright, so a turtling defender must tech or move.
    if (att.move === 'throw' && !att.moveHitDone && def.state !== 'ko') {
      const tm = att.moveData('throw');
      if (att.stateFrame >= tm.startup && att.stateFrame < tm.startup + tm.active) {
        if (Math.abs(att.x - def.x) < tm.range + 20 && Math.abs(att.y - def.y) < 80) {
          att.moveHitDone = true;
          tryThrow(att, def, this.fx, this.audio);
        }
      }
    }
    const box = att.attackBox();
    if (box && !att.moveHitDone && def.state !== 'ko') {
      if (boxesOverlap(box, def.hurtbox())) {
        att.moveHitDone = true;
        const m = att.moveData(att.move);
        const blocked = defBlocking && def.onGround;
        this.applyHit(att, def, m.dmg, m.kb, m.hitstun, blocked, box, m.chip);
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
        this.applyHit(att, def, p.dmg, p.kb, p.hitstun, blocked, { x: cx - 10, y: cy - 10, w: 20, h: 20 }, p.chip || 0, p.isSuper);
      }
    }
  }

  applyHit(att, def, dmg, kb, stun, blocked, box, chip = 1, isSuper = false) {
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    if (blocked) {
      // A block tapped in the 6 frames before impact is a parry: no chip,
      // the attacker staggers, the defender banks meter (parry.js).
      if (tryParry(att, def, this.fx, this.audio, { x: cx, y: cy })) return;
      def.takeHit(dmg, kb, stun, true, { chip });
      this.fx.blockSpark(cx, cy);
      this.fx.hitstop(2);
      this.audio.block();
      this.fx.floatText(cx, cy - 30, 'TAHAN', '#9fd8ff');
      return;
    }
    // Counter-hit: the defender was still winding up its own attack.
    const counter = def.inStartup();
    // Combo: the defender is still reeling, or the chain is still warm.
    const chained = def.state === 'hit' || att.comboTimer > 0;
    att.combo = chained ? att.combo + 1 : 1;
    att.comboTimer = COMBO_WINDOW;
    const scale = Math.max(0.5, Math.pow(COMBO_DECAY, att.combo - 1));
    // LAPAR: a hungry attacker hits a quarter harder — the comeback is
    // priced into every strike, throw and projectile, not just the jab.
    const hungryMult = att.hungry ? LAPAR.dmgMult : 1;
    const finalDmg = Math.max(1, Math.round(dmg * scale * (counter ? COUNTER_BONUS : 1) * hungryMult));
    def.takeHit(finalDmg, kb, stun, false);
    att.gainMeter(Math.round(METER.onHitDealt * (att.hungry ? LAPAR.meterMult : 1)));
    const heavy = finalDmg >= 9 || isSuper || counter;
    this.fx.hitSpark(cx, cy, heavy);
    this.fx.hitstop(isSuper ? 6 : finalDmg >= 9 ? 4 : 3);
    this.fx.shake(isSuper ? 10 : finalDmg >= 9 ? 7 : 4);
    if (counter) {
      this.fx.floatText(cx, cy - 58, 'COUNTER!', '#ff5d8f');
      this.audio.counter();
    }
    this.fx.floatText(cx, cy - 34, `-${finalDmg}`, '#ffe66d');
    if (att.combo >= 2) {
      this.fx.floatText(att.x, att.y - 150, `KOMBO x${att.combo}`, '#ffd166');
    }
    this.audio.hit(heavy);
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
