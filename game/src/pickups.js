// pickups.js — the sate cart drops food, and food is worth fighting over.
// Each time the gerobak rolls past it drops one thing from the grill: a
// skewer of sate (TUSUK SATE, +15 HP) or a glass of iced tea (GELAS ES
// TEH, +60 meter), alternating passes. The drop falls from the cart, lands
// on the pavement, and sits there glowing for 12 seconds — walk over it to
// grab it. The cart was scenery in rev3; now it changes where both fighters
// want to stand, because the hungry fighter who reaches the skewer first
// gets the round back.

import { GROUND_Y, STAGE_LEFT, STAGE_RIGHT } from './config.js';

export const PICKUP = {
  sate: { label: 'TUSUK SATE', heal: 15, meter: 0, color: '#ffd166', sub: '+15 HP' },
  teh: { label: 'GELAS ES TEH', heal: 0, meter: 60, color: '#7fd8cd', sub: '+60 METER' },
  lifeFrames: 720,   // 12 seconds on the pavement, then it goes cold
  grabRange: 46,     // how close a fighter's feet must be to grab it
};

export class Pickups {
  constructor() {
    this.items = [];
    this.dropCount = 0;   // which kind drops next: sate, teh, sate, teh…
    this.dropAnnounced = false;
  }

  reset() {
    this.items = [];
    this.dropCount = 0;
    this.dropAnnounced = false;
  }

  // The cart just started a pass: one thing falls off the grill.
  drop(x) {
    if (this.items.length >= 2) return null;
    const kind = this.dropCount % 2 === 0 ? 'sate' : 'teh';
    this.dropCount++;
    const item = {
      kind, x: Math.max(STAGE_LEFT + 40, Math.min(STAGE_RIGHT - 40, x)),
      y: 516, vy: 0, life: PICKUP.lifeFrames, landed: false, bounce: 0,
    };
    this.items.push(item);
    return item;
  }

  update(fx) {
    for (const it of this.items) {
      if (!it.landed) {
        it.vy += 0.5;
        it.y += it.vy;
        if (it.y >= GROUND_Y - 8) {
          it.y = GROUND_Y - 8;
          if (it.vy > 3) { it.vy = -it.vy * 0.35; it.bounce++; }
          else { it.vy = 0; it.landed = true; }
        }
      }
      it.life--;
    }
    this.items = this.items.filter((it) => it.life > 0);
    void fx;
  }

  // A fighter standing on the pavement over the drop grabs it. The reward
  // is capped — a full fighter gains nothing from a skewer, so the grab
  // matters most to the one who is losing.
  tryGrab(f, fx, audio) {
    if (f.state === 'ko') return null;
    for (const it of this.items) {
      if (!it.landed) continue;
      if (!f.onGround) continue;
      if (Math.abs(f.x - it.x) > PICKUP.grabRange) continue;
      const spec = PICKUP[it.kind];
      const healed = Math.min(spec.heal, 100 - f.hp);
      f.hp = Math.min(100, f.hp + spec.heal);
      f.gainMeter(spec.meter);
      it.life = 0;
      this.items = this.items.filter((i) => i.life > 0);
      fx.dust(f.x, GROUND_Y - 30, 8);
      fx.floatText(f.x, f.y - 170, spec.sub, spec.color);
      fx.floatText(f.x, f.y - 196, spec.label, spec.color);
      if (audio) audio.pickup();
      void healed;
      return { kind: it.kind, healed, meter: spec.meter };
    }
    return null;
  }
}
