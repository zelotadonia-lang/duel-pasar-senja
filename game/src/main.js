// main.js — the loop and the match: phases (title, select, intro, fight, ko,
// roundEnd, matchEnd), the 60-second clock, best-of-3 rounds, hitstop,
// KO slow-mo, the attract-mode CPU and the deterministic screenshot poses.
// One job: advance the state and hand it to render.js every frame.

import { VIEW, GROUND_Y, ROUND_TIME, ROUNDS_TO_WIN, RAIN_ROUND, IDLE_CPU_AFTER_MS, FIGHTERS, FIGHTER_ORDER, DIFFICULTY, LAPAR, clamp } from './config.js';
import { Fighter } from './fighters.js';
import { Combat } from './combat.js';
import { Effects } from './effects.js';
import { SoundBoard } from './audio.js';
import { Renderer } from './render.js';
import { SateCart } from './cart.js';
import { Pickups, PICKUP } from './pickups.js';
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
  phase: 'title',        // title | select | intro | fight | ko | roundEnd | matchEnd
  phaseFrame: 0,
  round: 1,
  timeLeft: ROUND_TIME,
  p1: new Fighter(FIGHTERS.sate, 'p1', 440),
  p2: new Fighter(FIGHTERS.bakso, 'p2', 840),
  fx, combat, audio,
  introText: '', introSub: '', roundText: '', matchWinner: null,
  slowmo: 0,             // frames of KO slow motion left
  frozen: false,         // screenshot pose: render once, never advance
  difficulty: 'serius',  // 'santai' | 'serius', picked on the title screen
  selP1: 0, selP2: 1,    // character-select cursor per player (FIGHTER_ORDER)
  selP1Done: false, selP2Done: false,
  cart: new SateCart(),  // the gerobak sate that rolls past twice a round
  pickups: new Pickups(), // food the cart drops — worth fighting over
  cartDropDone: false,   // this pass already dropped its food (re-armed per pass)
  koAtCart: false,       // this round's KO happened while the cart passed
};

// Read-only handle for play-testing and the hosted top-10 page's console:
// window.__duel.phase, .p1.hp, .round and friends. It changes nothing.
window.__duel = game;

initInput(canvas);

function selectedDef(slot) {
  return FIGHTERS[FIGHTER_ORDER[slot]];
}

// ---- match flow
function startMatch() {
  game.p1 = new Fighter(selectedDef(game.selP1), 'p1', 440);
  game.p2 = new Fighter(selectedDef(game.selP2), 'p2', 840);
  game.round = 1;
  startRound();
}

function startRound() {
  game.p1.reset(440);
  game.p2.reset(840);
  // Round 3: the rain comes down and the wet pavement slides.
  const rain = game.round >= RAIN_ROUND;
  game.p1.slippery = rain;
  game.p2.slippery = rain;
  combat.reset();
  fx.reset();
  game.cart.reset();
  game.pickups.reset();
  game.cartDropDone = false;
  game.koAtCart = false;
  game.timeLeft = ROUND_TIME;
  game.phase = 'intro';
  game.phaseFrame = 0;
  game.introText = `RONDE ${game.round}`;
  game.introSub = rain ? 'HUJAN DERAS — LANTAI LICIN!' : '';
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
  // A KO while the sate cart rolls past is the round's best moment: coins
  // burst over the loser and the screen names it.
  game.koAtCart = game.cart.active;
  if (game.koAtCart) {
    game.cart.cheer = 150;
    fx.coinBurst(loser.x, GROUND_Y - 60, 16);
    fx.floatText(VIEW.w / 2, 430, 'KO DI DEPAN GEROBAK!', '#ffd166');
  }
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

// ---- CPU: reads the fight like a player — footsies at its own kick range,
// punishes a whiffed attack in recovery, blocks an incoming projectile,
// spends a full meter on a special and a full super bar when the foe is
// nearly done. Rev3: it also throws a turtling foe, parries a telegraphed
// strike now and then, techs a throw it sees coming, and jumps in with an
// air kick. Difficulty sets how fast it reacts and how often it commits.
function cpuInput(me, foe) {
  const inp = { left: false, right: false, jump: false, block: false, blockTap: false, jab: false, kick: false, special: false, throw: false, taunt: false };
  const d = DIFFICULTY[game.difficulty];
  if (me.state === 'hit' || me.state === 'blockstun' || me.state === 'ko' || me.state === 'stagger' || me.state === 'thrown' || me.state === 'taunt') return inp;
  const dx = foe.x - me.x;
  const dist = Math.abs(dx);
  const dir = dx > 0 ? 1 : -1;
  const toward = dir > 0 ? 'right' : 'left';
  const away = dir > 0 ? 'left' : 'right';
  const pref = me.moveData('kick').range + 30; // its own footsies range

  // Food on the pavement beats footsies: if a pickup is lying closer to
  // me than the foe is dangerous, go and eat it first.
  const drop = game.pickups.items.find((it) => it.landed);
  if (drop && me.onGround && foe.state !== 'jab' && foe.state !== 'kick') {
    const myGap = Math.abs(drop.x - me.x);
    const foeGap = Math.abs(drop.x - foe.x);
    if (myGap < 320 && myGap < foeGap + 60) {
      if (myGap > PICKUP.grabRange) { inp[drop.x > me.x ? 'right' : 'left'] = true; return inp; }
    }
  }
  // Ahead on health, far away, meter short of a bar: show off, bank +40.
  if (foe.hp <= 30 && dist > 320 && me.meter < 100 && Math.random() < 0.08) {
    inp.taunt = true; return inp;
  }

  // The foe is winding up a throw: tech it by pressing throw in the same beat.
  if (foe.state === 'throw' && dist < 110 && Math.random() < 0.35) {
    inp.throw = true; return inp;
  }
  // Airborne over the foe: bring the boot down.
  if (!me.onGround && dist < 100 && foe.onGround) {
    inp.kick = true; return inp;
  }
  // A projectile is already on its way: block it, or hop over it.
  const projComing = combat.projectiles.some((p) => p.owner === foe.side && Math.sign(p.vx) === dir);
  if (projComing && me.onGround) {
    if (Math.random() < d.blockChance) { inp.block = true; return inp; }
    if (Math.random() < 0.3) { inp.jump = true; inp[toward] = true; return inp; }
  }
  // The foe is winding up close: hold block — and sometimes time it as a
  // parry, tapping block fresh right before the strike lands.
  if (['jab', 'kick'].includes(foe.state) && dist < 150 && Math.random() < d.blockChance * 0.7) {
    inp.block = true;
    if (Math.random() < 0.18) inp.blockTap = true;
    return inp;
  }

  // One decision per reaction window; between decisions it only walks.
  if (me.cpuCd > 0) {
    if (dist > pref + 24) inp[toward] = true;
    else if (dist < pref - 46 && Math.random() < 0.4) inp[away] = true;
    return inp;
  }
  me.cpuCd = d.reactFrames + Math.floor(Math.random() * 10);

  // The foe is turtling up close: throw them — a throw beats a block.
  if (foe.state === 'block' && dist < 80 && Math.random() < d.punishChance * 0.6) {
    inp.throw = true; return inp;
  }
  // Whiff punish: the foe missed and is stuck in recovery — step in and hit.
  if (foe.inRecovery() && dist < me.moveData('kick').range + 24 && Math.random() < d.punishChance) {
    if (dist > me.moveData('jab').range) { inp.kick = true; } else { inp.jab = true; }
    return inp;
  }
  // Full super bar and the foe is nearly done (or it is the rainy decider):
  // spend it now.
  if (me.meter >= 200 && !me.superUsed && (foe.hp <= 35 || game.round >= RAIN_ROUND) && dist > 120) {
    inp.special = true; return inp;
  }
  // Full special bar at long range: throw the projectile.
  if (me.meter >= 100 && dist > 170 && Math.random() < d.specialChance) {
    inp.special = true; return inp;
  }
  // Footsies: close the gap, or back off when crowded.
  if (dist > pref + 24) {
    inp[toward] = true;
    if (dist > 260 && Math.random() < d.jumpChance) inp.jump = true;
    return inp;
  }
  if (dist < pref - 46) { inp[away] = true; return inp; }
  // In range: strike, with the faster fighter jabbing more often.
  const r = Math.random();
  const jabBias = me.def.id === 'esteh' ? 0.55 : 0.4;
  if (r < jabBias) inp.jab = true;
  else if (r < 0.72) inp.kick = true;
  else if (r < 0.8 && me.meter >= 100) inp.special = true;
  else if (r < 0.88) inp[away] = true;
  else inp.block = true;
  return inp;
}

function humanOrCpu(side, fighter, foe, now) {
  const inp = readPlayer(side);
  const touched = inp.left || inp.right || inp.jump || inp.block || inp.jab || inp.kick || inp.special || inp.throw || inp.taunt;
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
    if (globalKey('Digit1')) game.difficulty = 'santai';
    if (globalKey('Digit2')) game.difficulty = 'serius';
    const start = globalKey('Enter') || globalKey('NumpadEnter') || mouseClicked();
    const m = mousePos();
    const onButton = m.x > VIEW.w / 2 - 190 && m.x < VIEW.w / 2 + 190 && m.y > 528 && m.y < 592;
    if (start && (!mouseClicked() || onButton)) {
      audio.ensure();
      game.selP1 = 0; game.selP2 = 1;
      game.selP1Done = false; game.selP2Done = false;
      game.phase = 'select';
      game.phaseFrame = 0;
    }
    endFrame();
    return;
  }

  if (game.phase === 'select') {
    // P1 cycles with A/D, confirms with F; P2 cycles with arrows, confirms
    // with K. Enter confirms both at once (mouse players, attract mode).
    const i1 = readPlayer('p1');
    const i2 = readPlayer('p2');
    if (!game.selP1Done) {
      if (globalKey('KeyA')) game.selP1 = (game.selP1 + FIGHTER_ORDER.length - 1) % FIGHTER_ORDER.length;
      if (globalKey('KeyD')) game.selP1 = (game.selP1 + 1) % FIGHTER_ORDER.length;
      if (i1.jab) game.selP1Done = true;
    }
    if (!game.selP2Done) {
      if (globalKey('ArrowLeft')) game.selP2 = (game.selP2 + FIGHTER_ORDER.length - 1) % FIGHTER_ORDER.length;
      if (globalKey('ArrowRight')) game.selP2 = (game.selP2 + 1) % FIGHTER_ORDER.length;
      if (i2.jab) game.selP2Done = true;
    }
    // No mirror matches: the second pick slides off a taken fighter.
    if (game.selP1Done && game.selP2 === game.selP1) game.selP2 = (game.selP2 + 1) % FIGHTER_ORDER.length;
    if (game.selP1Done && game.selP2Done) { audio.bell(); startMatch(); endFrame(); return; }
    if (globalKey('Enter') || globalKey('NumpadEnter')) {
      if (game.selP1 === game.selP2) game.selP2 = (game.selP2 + 1) % FIGHTER_ORDER.length;
      audio.bell(); startMatch(); endFrame(); return;
    }
    // Preview fighters pose on the stage behind the cards.
    game.p1.def = selectedDef(game.selP1);
    game.p2.def = selectedDef(game.selP2);
    game.p1.x = 470; game.p2.x = 810;
    game.p1.state = 'idle'; game.p2.state = 'idle';
    game.p1.stateFrame++; game.p2.stateFrame++;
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
    // The cart just rolled in: something falls off the grill once the cart
    // reaches the middle of the street — mid-stage, where both fighters
    // can reach it, not off at the edge where it started. Announce it so
    // both players turn their heads at the same moment.
    const cartWasActive = game.cart.active;
    game.cart.update(game.timeLeft, game.phase);
    if (!game.cart.active && cartWasActive) game.cartDropDone = false;
    if (game.cart.active && !game.cartDropDone && game.cart.x >= 480) {
      game.cartDropDone = true;
      const dropped = game.pickups.drop(game.cart.x);
      if (dropped) {
        const spec = PICKUP[dropped.kind];
        fx.floatText(VIEW.w / 2, 300, `${spec.label} JATUH!`, spec.color);
        game.cart.cheer = 150;
      }
    }
    game.pickups.update(fx);
    game.pickups.tryGrab(game.p1, fx, audio);
    game.pickups.tryGrab(game.p2, fx, audio);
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
    // A finished taunt banks +40 meter and the crowd answers; the fighter
    // set the flag in update(), the loop pays it here (fighters own no fx).
    for (const f of [game.p1, game.p2]) {
      if (f.tauntReward) {
        f.tauntReward = false;
        f.gainMeter(LAPAR.tauntMeter);
        fx.floatText(f.x, f.y - 170, 'HEH!', '#ffd166');
        fx.floatText(f.x, f.y - 204, `+${LAPAR.tauntMeter} METER`, '#ffd166');
        fx.dust(f.x, GROUND_Y - 20, 5);
        game.cart.cheer = Math.max(game.cart.cheer, 60);
        audio.taunt();
      }
      // Hunger arrives once per round with a low rumble — the sound of an
      // empty stomach, and the warning that this fighter now hits harder.
      if (f.hungry && !f.hungryNotified) {
        f.hungryNotified = true;
        audio.lapar();
        fx.floatText(f.x, f.y - 170, 'LAPAR!', '#ff6b35');
      }
    }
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
