// shots.js — deterministic poses for the entry's screenshots. Each pose sets
// the whole visible state (fighters, health, timer, particles) so a plain
// headless render of `?shot=<name>&seed=1` is the screenshot: no play, no
// timing luck, the same pixels every run. main.js freezes the loop after
// posing, so nothing moves between pose and capture.

import { GROUND_Y, FIGHTERS } from './config.js';

function basePose(game) {
  game.p1.reset(440);
  game.p2.reset(840);
  game.combat.reset();
  game.fx.reset();
  game.fx.seed(1);
  game.cart.reset();
  game.pickups.reset();
  game.koAtCart = false;
}

export function poseScene(game, name, seed) {
  game.fx.seed(seed || 1);

  if (name === 'title') {
    // Title screen with both fighters posed on the stage, naming the new
    // systems: jump, throw, parry, combo, counter-hit, two-stage super.
    basePose(game);
    game.p1.x = 470; game.p2.x = 810;
    game.phase = 'title';
    game.phaseFrame = 30;
    return;
  }

  if (name === 'cover') {
    // The pickup drop, round 2: the gerobak just rolled past and a skewer
    // of sate is glowing on the pavement between the fighters — Mbak Bakso
    // at 22 HP, hungry, ember ring burning, LAPAR! under her health bar,
    // Bang Sate closing in to steal it first.
    basePose(game);
    game.p1.def = FIGHTERS.sate;
    game.phase = 'fight';
    game.round = 2;
    game.timeLeft = 44;
    game.p1.hp = 100; game.p1.ghostHp = 100;
    game.p2.hp = 22; game.p2.ghostHp = 30;
    game.p1.roundsWon = 1; game.p2.roundsWon = 0;
    game.p1.meter = 120; game.p2.meter = 60;
    game.p1.combo = 2; game.p1.comboTimer = 30;
    game.p1.x = 470; game.p2.x = 730;
    game.p1.y = GROUND_Y; game.p2.y = GROUND_Y;
    game.p1.state = 'walk'; game.p1.stateFrame = 8; game.p1.walkCycle = 1.2;
    game.p2.state = 'idle'; game.p2.stateFrame = 10;
    game.pickups.items = [{ kind: 'sate', x: 600, y: GROUND_Y - 8, vy: 0, life: 600, landed: true, bounce: 0 }];
    game.fx.floatText(600, 330, 'TUSUK SATE JATUH!', '#ffd166');
    game.fx.dust(600, GROUND_Y, 6);
    return;
  }

  if (name === 'special') {
    // The taunt, round 1: Mas Es Teh stands open, hands on hips, HEH!
    // over his head and +40 METER banking — Mbak Bakso closing in to make
    // him pay for showing off.
    basePose(game);
    game.p1.def = FIGHTERS.esteh;
    game.phase = 'fight';
    game.round = 1;
    game.timeLeft = 38;
    game.p1.hp = 88; game.p1.ghostHp = 92;
    game.p2.hp = 71; game.p2.ghostHp = 71;
    game.p1.meter = 60; game.p2.meter = 46;
    game.p1.x = 520; game.p2.x = 780;
    game.p1.y = GROUND_Y; game.p2.y = GROUND_Y;
    game.p1.state = 'taunt'; game.p1.stateFrame = 20;
    game.p2.state = 'walk'; game.p2.stateFrame = 6; game.p2.walkCycle = 0.8;
    game.fx.floatText(520, GROUND_Y - 170, 'HEH!', '#ffd166');
    game.fx.floatText(520, GROUND_Y - 204, '+40 METER', '#ffd166');
    return;
  }

  if (name === 'ko') {
    // The round's end, round 3 in the rain, the sate cart rolling past as
    // the KO lands: Mbak Bakso down, Bang Sate's win pose, coins bursting
    // over the loser, KO DI DEPAN GEROBAK! under the K.O. banner.
    basePose(game);
    game.phase = 'ko';
    game.round = 3;
    game.timeLeft = 12;
    game.p1.hp = 41; game.p1.ghostHp = 41;
    game.p2.hp = 0; game.p2.ghostHp = 0;
    game.p1.roundsWon = 1; game.p2.roundsWon = 1;
    game.p1.meter = 200; game.p2.meter = 46;
    game.p1.x = 560; game.p2.x = 700;
    game.p1.y = GROUND_Y; game.p2.y = GROUND_Y;
    game.p1.state = 'win'; game.p1.stateFrame = 20;
    game.p2.state = 'ko'; game.p2.stateFrame = 30;
    game.cart.active = true;
    game.cart.x = 980;
    game.cart.cheer = 150;
    game.koAtCart = true;
    game.fx.coinBurst(700, GROUND_Y - 60, 14);
    game.fx.dust(700, GROUND_Y, 8);
    return;
  }

  // Unknown shot name: fall back to the title screen.
  basePose(game);
  game.phase = 'title';
}
