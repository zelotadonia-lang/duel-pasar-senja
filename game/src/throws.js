// throws.js — the grab: up close, a throw beats a block outright. It cannot
// be blocked, it breaks a turtling opponent, and it is the answer to the
// player who holds down-back all round. The defender can still escape: if
// they press throw in the same beat, both fighters bounce apart with a TECH!
// and nobody takes damage. A throw that lands lifts the victim off the
// pavement and slams them down for 8 damage.

export const THROW = {
  dmg: 8,            // unblockable damage on a landed throw
  techWindow: 6,     // frames after a throw tap in which a tech still works
  stunFrames: 22,    // frames the victim stays down after the slam
  launchVy: -9,      // how high the victim pops off the pavement
  meterGain: 14,     // meter the thrower banks, same as a landed hit
};

// Called from combat.js when the attacker's throw is in its active frames
// and the defender is in range. Returns 'landed', 'tech', or 'whiff' (the
// defender was out of reach, already down, or already being thrown).
export function tryThrow(att, def, fx, audio) {
  if (def.state === 'ko' || def.state === 'thrown' || def.state === 'hit') return 'whiff';
  // A tech is a throw pressed in the same beat — including a throw of your
  // own started a blink earlier, the classic simultaneous-grab escape.
  const techable = ['idle', 'walk', 'block', 'throw'].includes(def.state) && def.throwTapLeft > 0;
  if (techable) {
    att.vx = -att.facing * 5;
    def.vx = att.facing * 5;
    att.state = 'idle'; att.stateFrame = 0; att.move = null;
    def.state = 'idle'; def.stateFrame = 0; def.move = null;
    const mx = (att.x + def.x) / 2;
    fx.hitstop(3);
    fx.floatText(mx, att.y - 150, 'TECH!', '#9fd8ff');
    audio.block();
    return 'tech';
  }
  // Combo bookkeeping, same rule as a landed strike: a hit that lands
  // while the chain is warm extends it.
  const chained = def.state === 'hit' || att.comboTimer > 0;
  att.combo = chained ? att.combo + 1 : 1;
  att.comboTimer = 40;
  // LAPAR feeds the throw too: a hungry grabber slams a quarter harder.
  const throwDmg = Math.max(1, Math.round(THROW.dmg * (att.hungry ? 1.25 : 1)));
  def.takeThrow(throwDmg, att.facing);
  att.gainMeter(Math.round(THROW.meterGain * (att.hungry ? 1.5 : 1)));
  fx.hitstop(4);
  fx.shake(6);
  fx.dust(def.x, def.y, 8);
  fx.floatText(att.x + att.facing * 44, att.y - 150, 'LEMPAR!', '#ff9f7a');
  if (att.combo >= 2) fx.floatText(att.x, att.y - 178, `KOMBO x${att.combo}`, '#ffd166');
  audio.throwSlam();
  return 'landed';
}
