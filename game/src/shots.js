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
}

export function poseScene(game, name, seed) {
  game.fx.seed(seed || 1);

  if (name === 'title') {
    // Title screen with both fighters posed on the stage.
    basePose(game);
    game.p1.x = 470; game.p2.x = 810;
    game.phase = 'title';
    game.phaseFrame = 30;
    return;
  }

  if (name === 'cover') {
    // Mid-fight, round 2: Mas Es Teh's kick extended into Mbak Bakso, a
    // counter-hit mid-chain — combo counter, COUNTER! flash and sparks.
    basePose(game);
    game.p1.def = FIGHTERS.esteh;
    game.phase = 'fight';
    game.round = 2;
    game.timeLeft = 47;
    game.p1.hp = 100; game.p1.ghostHp = 100;
    game.p2.hp = 62; game.p2.ghostHp = 74;
    game.p1.roundsWon = 1; game.p2.roundsWon = 0;
    game.p1.meter = 158; game.p2.meter = 100;
    game.p1.combo = 3; game.p1.comboTimer = 30;
    game.p1.x = 560; game.p2.x = 660;
    game.p1.y = GROUND_Y; game.p2.y = GROUND_Y;
    game.p1.state = 'kick'; game.p1.move = 'kick'; game.p1.stateFrame = 11;
    game.p2.state = 'hit'; game.p2.stateFrame = 4;
    game.fx.hitSpark(648, GROUND_Y - 62, true);
    game.fx.floatText(648, GROUND_Y - 110, '-7', '#ffe66d');
    game.fx.floatText(648, GROUND_Y - 138, 'COUNTER!', '#ff5d8f');
    game.fx.floatText(560, GROUND_Y - 150, 'KOMBO x3', '#ffd166');
    game.fx.dust(560, GROUND_Y, 5);
    return;
  }

  if (name === 'special') {
    // Mbak Bakso's LV2 super mid-flight: the giant meatball, Bang Sate
    // blocking, blue block sparks, SUPER! banner.
    basePose(game);
    game.phase = 'fight';
    game.round = 1;
    game.timeLeft = 38;
    game.p1.hp = 71; game.p1.ghostHp = 78;
    game.p2.hp = 84; game.p2.ghostHp = 84;
    game.p1.meter = 22; game.p2.meter = 0;
    game.p1.x = 520; game.p2.x = 780;
    game.p1.y = GROUND_Y; game.p2.y = GROUND_Y;
    game.p1.state = 'block'; game.p1.stateFrame = 6;
    game.p2.state = 'super'; game.p2.move = 'super'; game.p2.stateFrame = 20;
    game.combat.projectiles.push({
      owner: 'p2', x: 640, y: GROUND_Y - 84, vx: -6.5, w: 54, h: 54,
      dmg: 26, kb: 14, hitstun: 24, color: '#ff5d8f', kind: 'super-bakso', spin: 1.2,
      isSuper: true, chip: 3,
    });
    game.fx.blockSpark(560, GROUND_Y - 70);
    game.fx.floatText(600, GROUND_Y - 130, 'BAKSO RAKSASA!', '#ff5d8f');
    return;
  }

  if (name === 'ko') {
    // The round's end, round 3 in the rain: Mbak Bakso down, K.O. banner,
    // Bang Sate's win pose, rain streaks over the stage.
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
    game.fx.hitSpark(690, GROUND_Y - 40, true);
    game.fx.dust(700, GROUND_Y, 8);
    return;
  }

  // Unknown shot name: fall back to the title screen.
  basePose(game);
  game.phase = 'title';
}
