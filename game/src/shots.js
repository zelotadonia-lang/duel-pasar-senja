// shots.js — deterministic poses for the entry's screenshots. Each pose sets
// the whole visible state (fighters, health, timer, particles) so a plain
// headless render of `?shot=<name>&seed=1` is the screenshot: no play, no
// timing luck, the same pixels every run. main.js freezes the loop after
// posing, so nothing moves between pose and capture.

import { GROUND_Y } from './config.js';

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
    // Mid-fight, round 2: Bang Sate's kick extended into Mbak Bakso, sparks
    // at the contact point, health bars showing real damage, timer at 47.
    basePose(game);
    game.phase = 'fight';
    game.round = 2;
    game.timeLeft = 47;
    game.p1.hp = 100; game.p1.ghostHp = 100;
    game.p2.hp = 62; game.p2.ghostHp = 74;
    game.p1.roundsWon = 1; game.p2.roundsWon = 0;
    game.p1.meter = 58; game.p2.meter = 100;
    game.p1.x = 560; game.p2.x = 660;
    game.p1.y = GROUND_Y; game.p2.y = GROUND_Y;
    game.p1.state = 'kick'; game.p1.move = 'kick'; game.p1.stateFrame = 11;
    game.p2.state = 'hit'; game.p2.stateFrame = 4;
    game.fx.hitSpark(648, GROUND_Y - 62, true);
    game.fx.floatText(648, GROUND_Y - 110, '-9', '#ffe66d');
    game.fx.dust(560, GROUND_Y, 5);
    return;
  }

  if (name === 'special') {
    // Mbak Bakso's meatball mid-flight, Bang Sate blocking, blue block sparks.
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
    game.p2.state = 'special'; game.p2.move = 'special'; game.p2.stateFrame = 18;
    game.combat.projectiles.push({
      owner: 'p2', x: 640, y: GROUND_Y - 84, vx: -7, w: 30, h: 30,
      dmg: 12, kb: 10, hitstun: 18, color: '#e8b04b', kind: 'bakso', spin: 1.2,
    });
    game.fx.blockSpark(560, GROUND_Y - 70);
    game.fx.floatText(600, GROUND_Y - 130, 'BAKSO URAT!', '#ffd166');
    return;
  }

  if (name === 'ko') {
    // The round's end: Mbak Bakso down, K.O. banner, Bang Sate's win pose.
    basePose(game);
    game.phase = 'ko';
    game.round = 3;
    game.timeLeft = 12;
    game.p1.hp = 41; game.p1.ghostHp = 41;
    game.p2.hp = 0; game.p2.ghostHp = 0;
    game.p1.roundsWon = 1; game.p2.roundsWon = 1;
    game.p1.meter = 100; game.p2.meter = 46;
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
