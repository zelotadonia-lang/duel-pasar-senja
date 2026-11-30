// parry.js — the timed block: pressing block in the few frames before a
// hit lands turns the block into a parry. The attacker staggers for 20
// frames, the defender banks +50 meter, and the screen says PARRY! in gold.
// This closes the triangle the title screen names: strike beats throw,
// throw beats block, block beats strike — and a parry beats a strike clean,
// so a round rewards reading the opponent (criterion 2), not mashing.

export const PARRY = {
  window: 6,          // frames after a block tap in which a hit parries
  staggerFrames: 20, // how long the parried attacker stands dazed
  meterGain: 50,      // meter the defender banks for a clean parry
};

// Called from combat.js when a hit would have been blocked. Returns true
// when the block was a parry (the hit is fully absorbed, no chip damage),
// false when it was an ordinary block and the caller should resolve it.
export function tryParry(att, def, fx, audio, at) {
  if (def.parryFrames <= 0 || def.state === 'blockstun') return false;
  att.state = 'stagger';
  att.stateFrame = 0;
  att.stunFrames = PARRY.staggerFrames;
  att.move = null;
  att.moveHitDone = true;
  def.parryFrames = 0;
  def.gainMeter(PARRY.meterGain);
  fx.parrySpark(at.x, at.y);
  fx.hitstop(4);
  fx.shake(5);
  fx.floatText(at.x, at.y - 58, 'PARRY!', '#ffd166');
  audio.parry();
  return true;
}
