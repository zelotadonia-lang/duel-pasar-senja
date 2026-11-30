// config.js — every number that tunes DUEL PASAR SENJA lives here and nowhere else.
// Palette: a Jakarta night market at 21.00 — dusk indigo, lantern amber, wet pavement.
// No external assets: every colour, shape and sound is drawn or synthesised in code.

export const VIEW = { w: 1280, h: 720 };
export const GROUND_Y = 620;          // pavement line fighters stand on
export const STAGE_LEFT = 90;          // how far a fighter may walk left
export const STAGE_RIGHT = 1190;       // how far a fighter may walk right
export const GRAVITY = 0.8;
export const JUMP_VEL = -14.5;
export const ROUND_TIME = 60;          // seconds per round
export const ROUNDS_TO_WIN = 2;        // best of 3
export const RAIN_ROUND = 3;           // round 3: heavy rain, slippery floor
export const IDLE_CPU_AFTER_MS = 6000; // no key for this long -> CPU takes over

export const PALETTE = {
  skyTop: '#1b1440',
  skyMid: '#3d1e5c',
  horizon: '#b34724',
  stallWood: '#5a3a28',
  stallAwning: '#c0392b',
  lantern: '#ff9f43',
  bulbWarm: '#ffb347',
  pavement: '#241f2e',
  pavementWet: '#3a3247',
  crowd: '#171224',
  cream: '#fff3d6',
  ink: '#171224',
  p1: '#e4572e',      // Bang Sate — red-orange
  p1Dark: '#9c2f14',
  p1Apron: '#f6e8c8',
  p2: '#2a9d8f',      // Mbak Bakso — teal
  p2Dark: '#14665d',
  p2Apron: '#1d3557',
  p3: '#f2c14e',      // Mas Es Teh — golden yellow
  p3Dark: '#8a5a00',
  p3Apron: '#eaf6ff',
  spark: '#ffe66d',
  sparkHot: '#ff6b35',
  hpFull: '#7ee787',
  hpLow: '#e5484d',
  meter: '#ffd166',
  super: '#ff5d8f',
  ghost: 'rgba(255,255,255,0.28)',
};

// Base move table; each fighter overrides the numbers that make its
// match-up learnable (criterion 2): the jab is fast and short, the kick is
// slow and long, the special is a projectile that costs a full meter bar.
export const MOVES = {
  jab:     { startup: 4,  active: 3, recovery: 9,  dmg: 5,  range: 56, height: 46, kb: 3, hitstun: 11, blockstun: 7,  chip: 1 },
  kick:    { startup: 9,  active: 4, recovery: 17, dmg: 9,  range: 88, height: 52, kb: 7, hitstun: 15, blockstun: 10, chip: 1 },
  special: { startup: 14, active: 1, recovery: 24, dmg: 12, range: 0,  height: 0,  kb: 9, hitstun: 18, blockstun: 12, chip: 0 },
  super:   { startup: 18, active: 1, recovery: 30, dmg: 24, range: 0,  height: 0,  kb: 12, hitstun: 22, blockstun: 14, chip: 3 },
  // Rev3: the throw beats a block outright (unblockable, techable); the
  // air kick is a jump-in that can cross up. Both are named on the title.
  throw:   { startup: 5,  active: 3, recovery: 16, dmg: 8,  range: 74, height: 60, kb: 10, hitstun: 20, blockstun: 0, chip: 0 },
  airkick: { startup: 3,  active: 6, recovery: 0,  dmg: 8,  range: 70, height: 55, kb: 8, hitstun: 14, blockstun: 9,  chip: 1 },
};

// A fighter's own numbers win over the base table where it says so.
export function moveFor(def, name) {
  const over = (def.moves && def.moves[name]) || {};
  return { ...MOVES[name], ...over };
}

export const PROJECTILE = {
  sate:  { speed: 9.5, w: 46, h: 10, dmg: 12, kb: 9,  hitstun: 18, color: '#ffd166' },
  bakso: { speed: 7.0, w: 30, h: 30, dmg: 12, kb: 10, hitstun: 18, color: '#e8b04b' },
  esteh: { speed: 11.0, w: 20, h: 26, dmg: 10, kb: 8,  hitstun: 16, color: '#ffd166' },
};

export const SUPER_PROJECTILE = {
  sate:  { speed: 12.0, w: 78, h: 16, dmg: 22, kb: 13, hitstun: 22, color: '#ff5d8f' },
  bakso: { speed: 6.5,  w: 54, h: 54, dmg: 26, kb: 14, hitstun: 24, color: '#ff5d8f' },
  esteh: { speed: 13.0, w: 34, h: 40, dmg: 20, kb: 12, hitstun: 22, color: '#ff5d8f' },
};

// Two-stage meter: 100 fills the special (LV1), 200 fills the super (LV2,
// once per round). Meter is earned by dealing and taking hits.
export const METER = { max: 200, onHitDealt: 14, onHitTaken: 7, onBlock: 4, specialCost: 100, superCost: 200 };

// LAPAR: the comeback. At 25 HP or less a fighter is hungry — hits deal
// 25% more and every meter gain is half again, so a losing round can turn
// on one good read. The HUD and the fighter both show it: a pulsing ember
// ring and a LAPAR! tag under the health bar.
export const LAPAR = {
  hpAtMost: 25,       // hunger starts here
  dmgMult: 1.25,      // damage dealt while hungry
  meterMult: 1.5,     // meter gained while hungry (dealt and taken)
  tauntMeter: 40,     // meter a finished taunt banks
  tauntFrames: 40,    // how long a taunt leaves you open
};

// CPU difficulty, picked on the title screen. Serius reacts twice as fast,
// blocks and punishes whiffs far more often; Santai is a warm-up.
export const DIFFICULTY = {
  santai: { label: 'SANTAI', reactFrames: 26, blockChance: 0.45, punishChance: 0.45, specialChance: 0.3, jumpChance: 0.12 },
  serius: { label: 'SERIUS', reactFrames: 12, blockChance: 0.7, punishChance: 0.85, specialChance: 0.55, jumpChance: 0.2 },
};

// Two players, one keyboard. P1 left hand (WASD + FGH + T + Y), P2 right
// hand (arrows + KL; + O + P). T / O throw up close; tapping block right
// before a hit lands parries it; Y / P is a taunt — 40 frames open, +40
// meter if it finishes, so showing off is a bet, not a pose.
export const CONTROLS = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', jab: 'KeyF', kick: 'KeyG', special: 'KeyH', throw: 'KeyT', taunt: 'KeyY' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', jab: 'KeyK', kick: 'KeyL', special: 'Semicolon', throw: 'KeyO', taunt: 'KeyP' },
};

// stats are 1–5 bars on the character-select card: speed / reach / power.
export const FIGHTERS = {
  sate: {
    id: 'sate', name: 'BANG SATE', short: 'SATE',
    color: PALETTE.p1, dark: PALETTE.p1Dark, apron: PALETTE.p1Apron,
    walkSpeed: 3.5, width: 62, height: 118,
    tagline: 'Tusuknya cepat, harganya pas.',
    specialName: 'TUSUK SATE', superName: 'HUJAN TUSUK',
    stats: { speed: 4, reach: 3, power: 3 },
    moves: {
      jab: { startup: 4, dmg: 5, range: 56 },
      kick: { startup: 9, dmg: 9, range: 88 },
    },
  },
  bakso: {
    id: 'bakso', name: 'MBAK BAKSO', short: 'BAKSO',
    color: PALETTE.p2, dark: PALETTE.p2Dark, apron: PALETTE.p2Apron,
    walkSpeed: 2.9, width: 70, height: 112,
    tagline: 'Satu mangkuk, sekali pukul.',
    specialName: 'BAKSO URAT', superName: 'BAKSO RAKSASA',
    stats: { speed: 2, reach: 5, power: 5 },
    moves: {
      jab: { startup: 6, dmg: 6, range: 64 },
      kick: { startup: 11, dmg: 11, range: 100 },
    },
  },
  esteh: {
    id: 'esteh', name: 'MAS ES TEH', short: 'ES TEH',
    color: PALETTE.p3, dark: PALETTE.p3Dark, apron: PALETTE.p3Apron,
    walkSpeed: 4.2, width: 54, height: 128,
    tagline: 'Manis di depan, dingin di akhir.',
    specialName: 'GELAS TERBANG', superName: 'BANJIR ES TEH',
    stats: { speed: 5, reach: 4, power: 2 },
    moves: {
      jab: { startup: 3, dmg: 4, range: 50 },
      kick: { startup: 8, dmg: 7, range: 96 },
    },
  },
};

export const FIGHTER_ORDER = ['sate', 'bakso', 'esteh'];

// Seeded RNG for deterministic screenshot scenes (shots.js). Gameplay uses
// Math.random; only the posed scenes need repeatable particles.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
