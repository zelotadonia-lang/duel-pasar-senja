// jump.js — the air game: pressing kick while airborne throws a jump kick,
// a boot aimed down-forward that can cross up — jump clean over the foe and
// the kick lands from behind, because facing is re-read every frame. A jump
// kick trades the safety of the ground for a new angle of attack, and it is
// the third leg of the rev3 triangle alongside the throw and the parry.

export const AIRKICK = {
  dmg: 8,     // same weight as a standing kick's little brother, faster
  range: 70,  // forward reach of the boot from the body's edge
};

// The boot's box: below the feet, forward of the body, in the direction the
// fighter faces right now (which may already have flipped mid-jump).
export function airKickBox(f) {
  const m = f.moveData('airkick');
  const reach = m.range;
  const x0 = f.facing === 1 ? f.x + f.w / 2 - 6 : f.x - f.w / 2 - reach + 6;
  return { x: x0, y: f.y - 42, w: reach, h: 56 };
}
