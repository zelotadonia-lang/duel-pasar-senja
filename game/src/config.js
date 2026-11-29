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
  spark: '#ffe66d',
  sparkHot: '#ff6b35',
  hpFull: '#7ee787',
  hpLow: '#e5484d',
  meter: '#ffd166',
  ghost: 'rgba(255,255,255,0.28)',
};

// One move table, shared by both fighters; reach/recovery is what makes the
// match-up learnable (criterion 2): the jab is fast and short, the kick is
// slow and long, the special is a projectile that costs a full meter.
export const MOVES = {
  jab:     { startup: 4,  active: 3, recovery: 9,  dmg: 5,  range: 56, height: 46, kb: 3, hitstun: 11, blockstun: 7,  chip: 1 },
  kick:    { startup: 9,  active: 4, recovery: 17, dmg: 9,  range: 88, height: 52, kb: 7, hitstun: 15, blockstun: 10, chip: 1 },
  special: { startup: 14, active: 1, recovery: 24, dmg: 12, range: 0,  height: 0,  kb: 9, hitstun: 18, blockstun: 12, chip: 0 },
};

export const PROJECTILE = {
  sate:  { speed: 9.5, w: 46, h: 10, dmg: 12, kb: 9,  hitstun: 18, color: '#ffd166' },
  bakso: { speed: 7.0, w: 30, h: 30, dmg: 12, kb: 10, hitstun: 18, color: '#e8b04b' },
};

export const METER = { max: 100, onHitDealt: 14, onHitTaken: 7, onBlock: 4, specialCost: 100 };

// Two players, one keyboard. P1 left hand (WASD + FGH), P2 right hand (arrows + KL;).
export const CONTROLS = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', jab: 'KeyF', kick: 'KeyG', special: 'KeyH' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', jab: 'KeyK', kick: 'KeyL', special: 'Semicolon' },
};

export const FIGHTERS = {
  sate: {
    id: 'sate', name: 'BANG SATE', short: 'SATE',
    color: PALETTE.p1, dark: PALETTE.p1Dark, apron: PALETTE.p1Apron,
    walkSpeed: 3.5, width: 62, height: 118,
    tagline: 'Tusuknya cepat, harganya pas.',
    specialName: 'TUSUK SATE',
  },
  bakso: {
    id: 'bakso', name: 'MBAK BAKSO', short: 'BAKSO',
    color: PALETTE.p2, dark: PALETTE.p2Dark, apron: PALETTE.p2Apron,
    walkSpeed: 2.9, width: 70, height: 112,
    tagline: 'Satu mangkuk, sekali pukul.',
    specialName: 'BAKSO URAT',
  },
};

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
