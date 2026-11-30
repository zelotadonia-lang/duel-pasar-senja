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
    // The parry, round 2: Bang Sate taps block at the last instant, a gold
    // ring around him, Mbak Bakso dazed mid-swing — PARRY! in gold over a
    // live KOMBO x3 chain, meter past LV1.
    basePose(game);
    game.p1.def = FIGHTERS.sate;
    game.phase = 'fight';
    game.round = 2;
    game.timeLeft = 47;
    game.p1.hp = 100; game.p1.ghostHp = 100;
    game.p2.hp = 62; game.p2.ghostHp = 74;
    game.p1.roundsWon = 1; game.p2.roundsWon = 0;
    game.p1.meter = 158; game.p2.meter = 100;
    game.p1.combo = 3; game.p1.comboTimer = 30;
    game.p1.x = 520; game.p2.x = 660;
    game.p1.y = GROUND_Y; game.p2.y = GROUND_Y;
    game.p1.state = 'block'; game.p1.stateFrame = 6;
    game.p1.parryFrames = 6;
    game.p2.state = 'stagger'; game.p2.stateFrame = 8;
    game.fx.dust(610, GROUND_Y - 60, 6);
    game.fx.floatText(620, GROUND_Y - 170, 'PARRY!', '#ffd166');
    game.fx.floatText(500, GROUND_Y - 200, '+50 METER', '#ffd166');
    game.fx.dust(520, GROUND_Y, 5);
    return;
  }

  if (name === 'special') {
    // The throw, round 1: Mas Es Teh has both hands on Mbak Bakso and lifts
    // her clean off the pavement — LEMPAR! over the slam, dust at her feet.
    basePose(game);
    game.p1.def = FIGHTERS.esteh;
    game.phase = 'fight';
    game.round = 1;
    game.timeLeft = 38;
    game.p1.hp = 71; game.p1.ghostHp = 78;
    game.p2.hp = 84; game.p2.ghostHp = 84;
    game.p1.meter = 22; game.p2.meter = 46;
    game.p1.x = 560; game.p2.x = 640;
    game.p1.y = GROUND_Y; game.p2.y = GROUND_Y - 70;
    game.p1.state = 'throw'; game.p1.move = 'throw'; game.p1.stateFrame = 6;
    game.p2.state = 'thrown'; game.p2.stateFrame = 4;
    game.fx.dust(640, GROUND_Y, 8);
    game.fx.floatText(600, GROUND_Y - 150, 'LEMPAR!', '#ff9f7a');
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
