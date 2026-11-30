// input.js — keyboard + mouse state, per-player mappings, edge detection.
// One job: answer "is this key held / was it just pressed" for the loop.
// No game logic lives here; main.js and fighters.js ask, this file answers.

import { CONTROLS } from './config.js';

const held = new Set();      // codes currently down
const pressed = new Set();   // codes pressed since the last frame was consumed
let lastActivityAt = 0;      // ms timestamp of the last key/mouse activity
let mouse = { x: 0, y: 0, clicked: false };

export function initInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    held.add(e.code);
    lastActivityAt = performance.now();
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => { held.clear(); });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    mouse.clicked = true;
    lastActivityAt = performance.now();
  });
  lastActivityAt = performance.now();
}

// Called once per logic frame by main.js after the fighters have read it.
export function endFrame() {
  pressed.clear();
  mouse.clicked = false;
}

export function isHeld(code) { return held.has(code); }
export function wasPressed(code) { return pressed.has(code); }
export function mousePos() { return mouse; }
export function mouseClicked() { return mouse.clicked; }
export function idleMs(now) { return now - lastActivityAt; }

// Per-player reads. `side` is 'p1' or 'p2'.
export function readPlayer(side) {
  const c = CONTROLS[side];
  return {
    left: isHeld(c.left),
    right: isHeld(c.right),
    jump: wasPressed(c.jump),
    block: isHeld(c.block),
    blockTap: wasPressed(c.block),
    jab: wasPressed(c.jab),
    kick: wasPressed(c.kick),
    special: wasPressed(c.special),
    throw: wasPressed(c.throw),
    taunt: wasPressed(c.taunt),
  };
}

// Global keys the loop checks directly.
export function globalKey(code) { return wasPressed(code); }
