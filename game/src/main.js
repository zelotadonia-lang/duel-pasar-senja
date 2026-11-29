// main.js — the loop and the match: phases (title, intro, fight, ko,
// roundEnd, matchEnd), the 60-second clock, best-of-3 rounds, hitstop,
// KO slow-mo, the attract-mode CPU and the deterministic screenshot poses.
// One job: advance the state and hand it to render.js every frame.

import { VIEW, GROUND_Y, ROUND_TIME, ROUNDS_TO_WIN, IDLE_CPU_AFTER_MS, FIGHTERS, clamp } from './config.js';
import { Fighter } from './fighters.js';
import { Combat } from './combat.js';
import { Effects } from './effects.js';
import { SoundBoard } from './audio.js';
import { Renderer } from './render.js';
import { initInput, readPlayer, endFrame, globalKey, mouseClicked, mousePos, idleMs } from './input.js';
import { poseScene } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const audio = new SoundBoard();
const fx = new Effects();
const combat = new Combat(fx, audio);
const renderer = new Renderer(canvas);

const game = {
  phase: 'title',        // title | intro | fight | ko | roundEnd | matchEnd
  phaseFrame: 0,
  round: 1,
  timeLeft: ROUND_TIME,
  p1: new Fighter(FIGHTERS.sate, 'p1', 440),
  p2: new Fighter(FIGHTERS.bakso, 'p2', 840),
  fx, combat, audio,
  introText: '', introSub: '', roundText: '', matchWinner: null,
  slowmo: 0,             // frames of KO slow motion left
  frozen: false,         // screenshot pose: render once, never advance
};

// Read-only handle for play-testing and the hosted top-10 page's console:
// window.__duel.phase, .p1.hp, .round and friends. It changes nothing.
window.__duel = game;

initInput(canvas);

// ---- match flow
function startMatch() {
  game.p1.fullReset(440);
  game.p2.fullReset(840);
  game.round = 1;
  startRound();
}

function startRound() {
  game.p1.reset(440);
  game.p2.reset(840);
  combat.reset();
  fx.reset();
  game.timeLeft = ROUND_TIME;
  game.phase = 'intro';
  game.phaseFrame = 0;
  game.introText = `RONDE ${game.round}`;
  game.introSub = '';
}

function beginFight() {
  game.phase = 'fight';
  game.phaseFrame = 0;
  game.introText = 'FIGHT!';
  game.introSub = '';
  audio.bell();
  audio.startMusic();
  setTimeout(() => { if (game.phase === 'fight') { game.introText = ''; } }, 700);
}

function endRound(winner, reason) {
  winner.roundsWon++;
  game.phase = 'ko';
  game.phaseFrame = 0;
  game.slowmo = 42;
  fx.shake(9);
  audio.ko();
  const loser = winner === game.p1 ? game.p2 : game.p1;
  loser.state = 'ko';
  loser.stateFrame = 0;
  game.roundText = reason === 'time'
    ? `${winner.def.name} MENANG RONDE ${game.round}`
    : `${winner.def.name} MENANG RONDE ${game.round}`;
  setTimeout(() => {
    if (game.phase !== 'ko') return;
    if (winner.roundsWon >= ROUNDS_TO_WIN) {
      game.matchWinner = winner;
      winner.state = 'win';
      game.phase = 'matchEnd';
      game.phaseFrame = 0;
    } else {
      game.phase = 'roundEnd';
      game.phaseFrame = 0;
    }
  }, 1500);
}

// ---- attract-mode CPU: drives a fighter nobody has touched for a while
function cpuInput(me, foe) {
  const inp = { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false };
  const dx = foe.x - me.x;
  const dist = Math.abs(dx);
  const dir = dx > 0 ? 1 : -1;
  if (me.state === 'hit' || me.state === 'blockstun' || me.state === 'ko') return inp;
  // Block a close incoming attack or a projectile on its way.
  const foeAttacking = ['jab', 'kick', 'special'].includes(foe.state);
  const projComing = combat.projectiles.some((p) => p.owner === foe.side && (p.vx > 0) === (foe.x < me.x));
  if ((foeAttacking && dist < 130) || projComing) {
    if (Math.random() < 0.55) { inp.block = true; return inp; }
    if (projComing && Math.random() < 0.4) { inp.jump = true; return inp; }
  }
  if (dist > 95) {
    if (dir > 0) inp.right = true; else inp.left = true;
  } else {
    const r = Math.random();
    if (r < 0.45) inp.jab = true;
    else if (r < 0.7) inp.kick = true;
    else if (r < 0.8 && me.meter >= 100) inp.special = true;
    else if (r < 0.88) { if (dir > 0) inp.left = true; else inp.right = true; }
  }
  return inp;
}

function humanOrCpu(side, fighter, foe, now) {
  const inp = readPlayer(side);
  const touched = inp.left || inp.right || inp.jump || inp.block || inp.jab || inp.kick || inp.special;
  if (touched) {
    fighter.cpu = false;
    fighter.lastInputAt = now;
    return inp;
  }
  if (!fighter.lastInputAt) fighter.lastInputAt = now;
  if (now - fighter.lastInputAt > IDLE_CPU_AFTER_MS) {
    fighter.cpu = true;
    return cpuInput(fighter, foe);
  }
  return inp;
}

// ---- the frame
let last = performance.now();
let acc = 0;
const STEP = 1000 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  acc += Math.min(100, now - last);
  last = now;
  while (acc >= STEP) {
    acc -= STEP;
    tick(now);
  }
  renderer.draw(game);
}

function tick(now) {
  if (game.frozen) return;
  game.phaseFrame++;

  if (game.phase === 'title') {
    // Idle sway on the title screen.
    game.p1.state = 'idle'; game.p2.state = 'idle';
    game.p1.stateFrame++; game.p2.stateFrame++;
    const start = globalKey('Enter') || globalKey('NumpadEnter') || mouseClicked();
    const m = mousePos();
    const onButton = m.x > VIEW.w / 2 - 190 && m.x < VIEW.w / 2 + 190 && m.y > 528 && m.y < 592;
    if (start && (!mouseClicked() || onButton)) {
      audio.ensure();
      startMatch();
    }
    endFrame();
    return;
  }

  if (game.phase === 'intro') {
    if (game.phaseFrame === 1) game.introText = `RONDE ${game.round}`;
    if (game.phaseFrame === 55) { game.introText = 'FIGHT!'; audio.bell(); }
    if (game.phaseFrame === 85) beginFight();
    endFrame();
    return;
  }

  if (game.phase === 'fight') {
    // Hitstop freezes the world for a few frames so the hit lands.
    if (fx.hitstopLeft > 0) { fx.hitstopLeft--; endFrame(); return; }
    const scale = game.slowmo > 0 ? 0.35 : 1;
    if (game.slowmo > 0) game.slowmo--;

    // Clock.
    game.timeLeft -= (1 / 60) * scale;
    if (game.timeLeft <= 0) {
      game.timeLeft = 0;
      const winner = game.p1.hp === game.p2.hp ? (Math.random() < 0.5 ? game.p1 : game.p2) : (game.p1.hp > game.p2.hp ? game.p1 : game.p2);
      endRound(winner, 'time');
      endFrame();
      return;
    }

    const inp1 = humanOrCpu('p1', game.p1, game.p2, now);
    const inp2 = humanOrCpu('p2', game.p2, game.p1, now);
    game.p1.update(inp1, game.p2);
    game.p2.update(inp2, game.p1);
    game.p1.separateFrom(game.p2);
    combat.maybeFireSpecial(game.p1, game.p2);
    combat.maybeFireSpecial(game.p2, game.p1);
    combat.resolvePair(game.p1, game.p2, inp2.block);
    combat.resolvePair(game.p2, game.p1, inp1.block);
    combat.updateProjectiles();
    fx.update();

    // Ghost health bar chases the live bar.
    game.p1.ghostHp = game.p1.ghostHp === undefined ? game.p1.hp : Math.max(game.p1.hp, game.p1.ghostHp - 0.4);
    game.p2.ghostHp = game.p2.ghostHp === undefined ? game.p2.hp : Math.max(game.p2.hp, game.p2.ghostHp - 0.4);

    // KO by damage.
    if (game.p1.hp <= 0 || game.p2.hp <= 0) {
      endRound(game.p1.hp <= 0 ? game.p2 : game.p1, 'ko');
    }
    endFrame();
    return;
  }

  if (game.phase === 'ko' || game.phase === 'roundEnd' || game.phase === 'matchEnd') {
    fx.update();
    if (game.phase === 'roundEnd' && (globalKey('Enter') || mouseClicked())) {
      game.round++;
      startRound();
    }
    if (game.phase === 'matchEnd' && (globalKey('KeyR') || mouseClicked())) startMatch();
    if (globalKey('KeyR') && game.phase !== 'matchEnd') startMatch();
    endFrame();
    return;
  }

  endFrame();
}

// Global keys that work in every phase.
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM' && !e.repeat) audio.toggleMute();
  if (e.code === 'KeyR' && !e.repeat && (game.phase === 'fight' || game.phase === 'matchEnd')) startMatch();
});

// ---- screenshot poses (?shot=cover|special|ko|title&seed=1)
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') || '1');
  poseScene(game, shot, seed);
  game.frozen = true;
  renderer.draw(game);
} else {
  requestAnimationFrame(frame);
}
