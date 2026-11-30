// render.js — everything the eye sees: the night-market stage, the two
// fighters (drawn in code, distinct silhouettes and colours), the HUD and
// every screen. One job: draw the state main.js hands it. No logic here
// changes the state; it only reads it.

import { VIEW, GROUND_Y, PALETTE, FIGHTERS, FIGHTER_ORDER, clamp, lerp } from './config.js';
import { PICKUP } from './pickups.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
  }

  draw(game) {
    const ctx = this.ctx;
    this.time += 1 / 60;
    ctx.save();
    const off = game.fx.offset();
    ctx.translate(off.x, off.y);
    this.drawStage(ctx, game);
    if (game.phase !== 'title') {
      this.drawProjectiles(ctx, game);
      this.drawPickups(ctx, game);
      this.drawFighter(ctx, game.p2, game);
      this.drawFighter(ctx, game.p1, game);
      this.drawParticles(ctx, game);
      this.drawTexts(ctx, game);
      this.drawHUD(ctx, game);
    } else {
      // Title: the fighters stand posed on the stage behind the panel.
      this.drawFighter(ctx, game.p2, game);
      this.drawFighter(ctx, game.p1, game);
    }
    ctx.restore();
    this.drawScreens(ctx, game);
  }

  // ---- stage: dusk sky, rooftops, string lights, two stalls, crowd, wet street
  drawStage(ctx, game) {
    // Paint the WHOLE canvas every frame: anything left unpainted keeps the
    // previous frame's pixels (the title screen's button used to ghost into
    // the fight through the unpainted band behind the stalls).
    // Round 3 rains: the sky goes darker and colder.
    const rain = game.round >= 3 && game.phase !== 'title';
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
    g.addColorStop(0, rain ? '#120e2e' : PALETTE.skyTop);
    g.addColorStop(0.42, rain ? '#2a1844' : PALETTE.skyMid);
    g.addColorStop(0.6, rain ? '#5c2a1e' : PALETTE.horizon);
    g.addColorStop(0.63, '#241a3d');
    g.addColorStop(1, '#241a3d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);

    // Moon.
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#f7ead0';
    ctx.beginPath(); ctx.arc(1120, 92, 34, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.25;
    ctx.beginPath(); ctx.arc(1120, 92, 52, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Rooftop silhouettes with TV aerials.
    ctx.fillStyle = '#241a3d';
    const roofs = [[0, 400, 210, 70], [200, 380, 260, 90], [450, 405, 180, 65], [620, 385, 240, 85], [850, 400, 200, 70], [1040, 378, 240, 92]];
    for (const [x, y, w, h] of roofs) ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#241a3d'; ctx.lineWidth = 3;
    for (const [x, y] of [[120, 400], [560, 385], [940, 400]]) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 42); ctx.moveTo(x - 16, y - 30); ctx.lineTo(x + 16, y - 30); ctx.stroke();
    }
    // Lit windows.
    ctx.fillStyle = 'rgba(255,179,71,0.75)';
    for (const [x, y] of [[40, 420], [260, 405], [520, 425], [700, 410], [900, 420], [1100, 400], [1180, 415]]) {
      ctx.fillRect(x, y, 16, 20);
    }

    this.drawStall(ctx, 30, 'SATE', '#c0392b', true, game);
    this.drawStall(ctx, 1040, 'BAKSO', '#1d3557', false, game);

    // The sate cart rolls across the back of the stage twice a round.
    if (game.cart && game.cart.active && game.phase !== 'title') this.drawCart(ctx, game.cart);

    // String lights, two sagging runs with warm bulbs.
    this.drawLights(ctx, 60, 96, 1220, 150, 15);
    this.drawLights(ctx, 90, 176, 1190, 216, 13);

    // Crowd silhouettes along the bottom edge, bobbing gently — higher and
    // faster while the sate cart rolls past and the crowd cheers.
    const cheer = game.cart && game.cart.cheer > 0;
    ctx.fillStyle = PALETTE.crowd;
    for (let i = 0; i < 9; i++) {
      const x = 60 + i * 140 + (i % 2) * 40;
      const bob = Math.sin(this.time * (cheer ? 3.4 : 1.2) + i * 1.7) * (cheer ? 6 : 2);
      ctx.beginPath(); ctx.arc(x, 668 + bob, 17, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(x - 24, 682 + bob, 48, 40);
    }

    // Wet pavement with light pools under the bulbs.
    ctx.fillStyle = PALETTE.pavement;
    ctx.fillRect(0, GROUND_Y, VIEW.w, VIEW.h - GROUND_Y);
    ctx.fillStyle = PALETTE.pavementWet;
    for (const x of [180, 420, 700, 980, 1160]) {
      ctx.beginPath(); ctx.ellipse(x, 668, 90, 10, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,179,71,0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, GROUND_Y); ctx.lineTo(VIEW.w, GROUND_Y); ctx.stroke();
    if (rain) this.drawRain(ctx, game);
  }

  // Round-3 rain: diagonal streaks falling across the whole stage.
  drawRain(ctx, game) {
    ctx.save();
    ctx.strokeStyle = 'rgba(174,194,255,0.35)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 70; i++) {
      const x = (i * 97 + 53) % 1280;
      const y = ((i * 173 + this.time * 520) % 720);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 9, y + 22);
      ctx.stroke();
    }
    ctx.restore();
    void game;
  }

  drawStall(ctx, x, label, awning, left, game) {
    // Counter + posts.
    ctx.fillStyle = PALETTE.stallWood;
    ctx.fillRect(x, 500, 210, 120);
    ctx.fillStyle = '#3a2418';
    ctx.fillRect(x, 500, 210, 10);
    // Striped awning.
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 === 0 ? awning : '#f6e8c8';
      ctx.fillRect(x + i * 30, 452, 30, 48);
    }
    ctx.fillStyle = '#2c1a10';
    ctx.fillRect(x - 6, 452, 6, 168);
    ctx.fillRect(x + 210, 452, 6, 168);
    // Sign board with the stall's name.
    ctx.fillStyle = '#171224';
    rr(ctx, x + 48, 462, 114, 30, 6); ctx.fill();
    ctx.fillStyle = PALETTE.cream;
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + 105, 484);
    // Goods on the counter.
    if (left) {
      // Sate grill: skewers + rising smoke.
      ctx.strokeStyle = '#d9a066'; ctx.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath(); ctx.moveTo(x + 30 + i * 30, 500); ctx.lineTo(x + 44 + i * 30, 486); ctx.stroke();
      }
      ctx.fillStyle = '#e4572e';
      for (let i = 0; i < 5; i++) ctx.fillRect(x + 36 + i * 30, 482, 8, 8);
      ctx.fillStyle = 'rgba(220,220,220,0.35)';
      for (let i = 0; i < 3; i++) {
        const sy = 470 - ((this.time * 22 + i * 40) % 60);
        ctx.beginPath(); ctx.arc(x + 60 + i * 50, sy, 7, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      // Bakso cart: steamer pot + bowls.
      ctx.fillStyle = '#8d99ae';
      ctx.beginPath(); ctx.ellipse(x + 105, 492, 52, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(x + 55, 492, 100, 8);
      ctx.fillStyle = 'rgba(220,220,220,0.4)';
      for (let i = 0; i < 3; i++) {
        const sy = 478 - ((this.time * 18 + i * 36) % 52);
        ctx.beginPath(); ctx.arc(x + 80 + i * 26, sy, 6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#f6e8c8';
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + 40 + i * 22, 496, 9, 0, Math.PI * 2); ctx.fill(); }
    }
  }

  // The gerobak sate: wooden cart, striped awning, grill smoke, a vendor
  // pushing from behind, one warm lamp swinging over the sign.
  drawCart(ctx, cart) {
    const x = cart.x, top = 536;
    ctx.save();
    // Vendor pushing from behind (left side, cart rolls left to right).
    ctx.fillStyle = '#2c1a10';
    ctx.fillRect(x - 118, top + 18, 16, 52);
    ctx.beginPath(); ctx.arc(x - 110, top + 8, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e4572e';
    ctx.fillRect(x - 122, top - 2, 24, 6);
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(x - 106, top + 30, 26, 8);
    // Body.
    ctx.fillStyle = PALETTE.stallWood;
    ctx.fillRect(x - 96, top + 22, 192, 52);
    ctx.fillStyle = '#3a2418';
    ctx.fillRect(x - 96, top + 22, 192, 8);
    // Grill: skewers + smoke curling up.
    ctx.strokeStyle = '#d9a066'; ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(x - 70 + i * 28, top + 22); ctx.lineTo(x - 58 + i * 28, top + 8); ctx.stroke();
    }
    ctx.fillStyle = '#e4572e';
    for (let i = 0; i < 5; i++) ctx.fillRect(x - 64 + i * 28, top + 4, 8, 8);
    ctx.fillStyle = 'rgba(220,220,220,0.35)';
    for (let i = 0; i < 3; i++) {
      const sy = top - 6 - ((this.time * 22 + i * 40) % 56);
      ctx.beginPath(); ctx.arc(x - 50 + i * 46, sy, 7, 0, Math.PI * 2); ctx.fill();
    }
    // Striped awning + SATE sign.
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#c0392b' : '#f6e8c8';
      ctx.fillRect(x - 96 + i * 28, top - 22, 28, 44);
    }
    ctx.fillStyle = '#171224';
    rr(ctx, x - 40, top - 16, 80, 24, 5); ctx.fill();
    ctx.fillStyle = PALETTE.cream;
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SATE', x, top + 2);
    // Wheels + lamp.
    ctx.fillStyle = '#171224';
    ctx.beginPath(); ctx.arc(x - 62, top + 82, 14, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 62, top + 82, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.lantern;
    ctx.beginPath(); ctx.arc(x + 88, top - 8, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawLights(ctx, x0, y0, x1, y1, count) {
    ctx.strokeStyle = 'rgba(20,12,32,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const x = lerp(x0, x1, t);
      const y = lerp(y0, y1, t) + Math.sin(t * Math.PI) * 34;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const x = lerp(x0, x1, t);
      const y = lerp(y0, y1, t) + Math.sin(t * Math.PI) * 34;
      const flick = 0.75 + 0.25 * Math.sin(this.time * 3 + i * 2.1);
      ctx.fillStyle = i % 3 === 0 ? `rgba(230,57,70,${flick})` : `rgba(255,179,71,${flick})`;
      ctx.beginPath(); ctx.arc(x, y + 8, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(255,179,71,${0.12 * flick})`;
      ctx.beginPath(); ctx.arc(x, y + 8, 14, 0, Math.PI * 2); ctx.fill();
    }
  }

  // ---- fighters: procedural figures, one silhouette each
  drawFighter(ctx, f, game) {
    const d = f.def;
    const dir = f.facing;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(dir, 1);

    const skin = d.id === 'sate' ? '#8a5a2b' : '#c98d5a';
    const shirt = d.color, dark = d.dark, apron = d.apron;

    if (f.state === 'ko') {
      // Lying flat, head to the left, stars circling.
      ctx.rotate(-Math.PI / 2 * 0.92);
      ctx.translate(0, 6);
      this.fighterBody(ctx, { skin, shirt, dark, apron, pose: 'ko', frame: f.stateFrame, walk: 0, def: d });
      ctx.restore();
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const a = this.time * 2 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = PALETTE.spark;
        ctx.beginPath();
        ctx.arc(f.x + Math.cos(a) * 26, f.y - 108 + Math.sin(a) * 8, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    const bob = f.state === 'idle' ? Math.sin(this.time * 2.4 + (f.side === 'p1' ? 0 : 2)) * 2 : 0;
    const recoil = f.state === 'hit' ? -8 : 0;
    ctx.translate(recoil, bob);
    if (f.state === 'hit') ctx.rotate(-0.08);
    if (f.state === 'kick') ctx.rotate(-0.12);
    if (f.state === 'stagger') ctx.rotate(-0.05);
    if (f.state === 'thrown') ctx.rotate(-0.45);
    if (f.state === 'airkick') ctx.rotate(0.1);
    this.fighterBody(ctx, { skin, shirt, dark, apron, pose: f.state, frame: f.stateFrame, walk: f.walkCycle, def: d });
    // A live parry window reads as a gold ring around the fighter.
    if (f.parryFrames > 0) {
      ctx.strokeStyle = 'rgba(255,209,102,0.95)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -60, 54, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 13px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PARRY', 0, -124);
    }
    // LAPAR: a hungry fighter burns with a pulsing ember ring — the whole
    // street can see the comeback is armed.
    if (f.hungry) {
      const pulse = 0.55 + 0.35 * Math.sin(this.time * 6);
      ctx.strokeStyle = `rgba(255,107,53,${pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -60, 62 + Math.sin(this.time * 6) * 3, 0, Math.PI * 2); ctx.stroke();
    }
    // Dazed stars circling a parried fighter.
    if (f.state === 'stagger') {
      for (let i = 0; i < 3; i++) {
        const a = this.time * 3 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = PALETTE.spark;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 24, -112 + Math.sin(a) * 7, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Draws the figure facing +x, feet at (0,0). `pose` picks the limb layout.
  fighterBody(ctx, p) {
    const { skin, shirt, dark, apron, pose, frame, walk, def } = p;
    const legSwing = Math.sin(walk) * 12;
    const crouch = pose === 'block' || pose === 'blockstun' ? 10 : 0;
    const hipY = -46 - crouch;
    const shoulderY = -96 - crouch * 0.6;
    const headY = shoulderY - 16;

    // Back leg + back arm first (darker).
    ctx.fillStyle = dark;
    if (pose === 'kick') {
      ctx.fillRect(-16, hipY, 12, 46); // planted leg
    } else {
      const backSwing = pose === 'walk' ? -legSwing : 0;
      ctx.save();
      ctx.translate(-4, hipY);
      ctx.rotate(backSwing * 0.02);
      ctx.fillRect(-6, 0, 12, 46);
      ctx.restore();
    }
    // Back arm.
    ctx.save();
    ctx.translate(-6, shoulderY + 6);
    ctx.rotate(pose === 'block' || pose === 'blockstun' ? -1.1 : 0.35);
    ctx.fillRect(-5, 0, 10, 34);
    ctx.restore();

    // Torso (shirt) + apron.
    ctx.fillStyle = shirt;
    rr(ctx, -17, shoulderY, 34, 52 + crouch * 0.5, 8); ctx.fill();
    ctx.fillStyle = apron;
    rr(ctx, -11, shoulderY + 8, 22, 38 + crouch * 0.5, 5); ctx.fill();
    // Apron pocket + stall mark.
    ctx.fillStyle = dark;
    ctx.fillRect(2, shoulderY + 26, 8, 8);

    // Head.
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(2, headY, 14, 0, Math.PI * 2); ctx.fill();
    // Hair / headgear: sate wears a red headband, bakso a bun, es teh a cap.
    if (def.id === 'sate') {
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(-12, headY - 12, 30, 6);
      ctx.fillRect(14, headY - 12, 10, 14); // trailing tie
      ctx.fillStyle = '#171224';
      ctx.beginPath(); ctx.arc(2, headY - 14, 12, Math.PI, 0); ctx.fill();
    } else if (def.id === 'bakso') {
      ctx.fillStyle = '#171224';
      ctx.beginPath(); ctx.arc(2, headY - 13, 12, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.arc(-6, headY - 20, 7, 0, Math.PI * 2); ctx.fill();
    } else {
      // Mas Es Teh: a yellow cap, brim forward.
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath(); ctx.arc(2, headY - 10, 13, Math.PI, 0); ctx.fill();
      ctx.fillRect(-11, headY - 12, 30, 5);
      ctx.fillStyle = '#8a5a00';
      ctx.fillRect(12, headY - 12, 12, 5);
    }
    // Eye, always looking at the opponent.
    ctx.fillStyle = '#171224';
    ctx.beginPath(); ctx.arc(9, headY - 2, 2.4, 0, Math.PI * 2); ctx.fill();

    // Front leg.
    ctx.fillStyle = dark;
    if (pose === 'kick') {
      // Extended kick leg, horizontal.
      ctx.save();
      ctx.translate(8, hipY + 4);
      ctx.rotate(-0.12);
      ctx.fillRect(0, -6, 62, 12);
      ctx.restore();
      // Foot.
      ctx.fillStyle = '#171224';
      ctx.fillRect(66, hipY - 4, 14, 10);
    } else if (pose === 'airkick') {
      // Jump kick: the boot drives down-forward, body tucked behind it.
      ctx.save();
      ctx.translate(8, hipY + 4);
      ctx.rotate(0.85);
      ctx.fillRect(-6, 0, 12, 56);
      ctx.restore();
      ctx.fillStyle = '#171224';
      ctx.fillRect(38, hipY + 38, 14, 10);
      ctx.fillStyle = dark;
      ctx.fillRect(-16, hipY + 16, 12, 28); // tucked back leg
    } else {
      const frontSwing = pose === 'walk' ? legSwing : 0;
      ctx.save();
      ctx.translate(6, hipY);
      ctx.rotate(frontSwing * 0.02);
      ctx.fillRect(-6, 0, 12, 46);
      ctx.restore();
    }

    // Front arm + weapon, by pose.
    ctx.fillStyle = skin;
    const armY = shoulderY + 6;
    if (pose === 'jab') {
      ctx.fillRect(6, armY - 4, 46, 10);
      ctx.fillStyle = '#171224';
      ctx.fillRect(50, armY - 5, 10, 12);
    } else if (pose === 'throw') {
      // Both hands reaching for the grab.
      ctx.fillRect(6, armY - 4, 52, 10);
      ctx.fillRect(6, armY + 12, 48, 10);
      ctx.fillStyle = '#171224';
      ctx.fillRect(56, armY - 5, 10, 12);
      ctx.fillRect(52, armY + 11, 10, 12);
    } else if (pose === 'airkick') {
      // Arms swept back for balance while the boot goes down.
      ctx.save();
      ctx.translate(0, armY);
      ctx.rotate(0.9);
      ctx.fillRect(-5, 0, 10, 30);
      ctx.restore();
    } else if (pose === 'kick') {
      ctx.save();
      ctx.translate(0, armY);
      ctx.rotate(0.5);
      ctx.fillRect(-5, 0, 10, 30);
      ctx.restore();
    } else if (pose === 'special') {
      ctx.fillRect(6, armY - 16, 44, 10);
      ctx.fillStyle = '#171224';
      ctx.fillRect(48, armY - 17, 10, 12);
    } else if (pose === 'block' || pose === 'blockstun') {
      ctx.fillRect(4, armY - 12, 12, 30);
      ctx.save();
      ctx.translate(4, armY + 2);
      ctx.rotate(-0.9);
      ctx.fillRect(-5, 0, 10, 28);
      ctx.restore();
    } else if (pose === 'win') {
      ctx.save();
      ctx.translate(2, armY);
      ctx.rotate(-2.4);
      ctx.fillRect(-5, -34, 10, 36);
      ctx.restore();
    } else if (pose === 'taunt') {
      // Hands on hips, chin up: the front arm bends to the hip, the back
      // arm waves the opponent in.
      ctx.save();
      ctx.translate(6, armY + 10);
      ctx.rotate(0.9);
      ctx.fillRect(-5, 0, 10, 26);
      ctx.restore();
      ctx.save();
      ctx.translate(-6, armY + 6);
      ctx.rotate(1.9);
      ctx.fillRect(-5, -26, 10, 28);
      ctx.restore();
    } else {
      // Idle / walk / jump: arm hangs, weapon in hand.
      ctx.save();
      ctx.translate(6, armY);
      ctx.rotate(0.3);
      ctx.fillRect(-5, 0, 10, 32);
      ctx.restore();
    }

    // Weapon in the front hand.
    if (def.id === 'sate') {
      ctx.strokeStyle = '#d9a066'; ctx.lineWidth = 3;
      const wy = pose === 'jab' ? armY - 2 : pose === 'special' ? armY - 12 : armY + 26;
      const wx = pose === 'jab' ? 58 : pose === 'special' ? 56 : 12;
      ctx.beginPath(); ctx.moveTo(wx - 14, wy); ctx.lineTo(wx + 16, wy - 4); ctx.stroke();
      ctx.fillStyle = '#e4572e';
      ctx.fillRect(wx - 6, wy - 8, 7, 7);
      ctx.fillRect(wx + 4, wy - 9, 7, 7);
    } else if (def.id === 'esteh') {
      // A tall glass of iced tea, straw sticking out.
      const wy = pose === 'jab' ? armY - 2 : pose === 'special' ? armY - 12 : armY + 26;
      const wx = pose === 'jab' ? 56 : pose === 'special' ? 54 : 12;
      ctx.fillStyle = '#eaf6ff';
      ctx.fillRect(wx - 5, wy - 10, 12, 20);
      ctx.fillStyle = '#c98d3a';
      ctx.fillRect(wx - 3, wy - 6, 8, 14);
      ctx.strokeStyle = '#ff5d8f'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(wx + 2, wy - 10); ctx.lineTo(wx + 8, wy - 20); ctx.stroke();
    } else {
      const wy = pose === 'kick' ? armY + 14 : armY + 26;
      ctx.strokeStyle = '#8d99ae'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(8, wy - 16); ctx.lineTo(16, wy + 8); ctx.stroke();
      ctx.fillStyle = '#8d99ae';
      ctx.beginPath(); ctx.arc(17, wy + 12, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8b04b';
      ctx.beginPath(); ctx.arc(17, wy + 12, 5, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawProjectiles(ctx, game) {
    for (const p of game.combat.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      const isSuper = p.kind.startsWith('super-');
      const base = isSuper ? p.kind.slice(6) : p.kind;
      if (base === 'sate') {
        ctx.strokeStyle = isSuper ? '#ff5d8f' : '#d9a066'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(22, 0); ctx.stroke();
        if (isSuper) { ctx.beginPath(); ctx.moveTo(-22, -12); ctx.lineTo(22, -12); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-22, 12); ctx.lineTo(22, 12); ctx.stroke(); }
        ctx.fillStyle = isSuper ? '#ff5d8f' : '#e4572e';
        for (const dx of [-12, 0, 12]) { ctx.beginPath(); ctx.arc(dx, 0, 5, 0, Math.PI * 2); ctx.fill(); }
      } else if (base === 'esteh') {
        ctx.fillStyle = '#eaf6ff';
        ctx.fillRect(-8, -14, 16, 28);
        ctx.fillStyle = '#c98d3a';
        ctx.fillRect(-6, -8, 12, 20);
        ctx.strokeStyle = '#ff5d8f'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(2, -14); ctx.lineTo(8, -24); ctx.stroke();
        if (isSuper) {
          ctx.fillStyle = 'rgba(255,93,143,0.5)';
          ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        ctx.rotate(p.spin);
        ctx.fillStyle = isSuper ? '#ff5d8f' : '#e8b04b';
        ctx.beginPath(); ctx.arc(0, 0, isSuper ? 26 : 15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c98d3a';
        ctx.beginPath(); ctx.arc(-5, -5, 5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(6, 4, 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  // Food the cart dropped: a skewer or a glass, glowing on the pavement
  // until someone walks over it. About to go cold, it blinks.
  drawPickups(ctx, game) {
    for (const it of game.pickups.items) {
      const spec = PICKUP[it.kind];
      const bob = it.landed ? Math.sin(this.time * 3 + it.x) * 3 : 0;
      const blink = it.life < 180 ? (Math.floor(it.life / 12) % 2 === 0 ? 1 : 0.3) : 1;
      ctx.save();
      ctx.globalAlpha = blink;
      ctx.translate(it.x, it.y + bob);
      // Warm glow under the drop, so it reads from across the stage.
      ctx.fillStyle = it.kind === 'sate' ? 'rgba(255,209,102,0.22)' : 'rgba(127,216,205,0.22)';
      ctx.beginPath(); ctx.ellipse(0, 6, 34, 8, 0, 0, Math.PI * 2); ctx.fill();
      if (it.kind === 'sate') {
        ctx.strokeStyle = '#d9a066'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(22, 0); ctx.stroke();
        ctx.fillStyle = '#e4572e';
        for (const dx of [-12, 0, 12]) { ctx.beginPath(); ctx.arc(dx, -2, 6, 0, Math.PI * 2); ctx.fill(); }
      } else {
        ctx.fillStyle = '#eaf6ff';
        ctx.fillRect(-8, -18, 16, 22);
        ctx.fillStyle = '#c98d3a';
        ctx.fillRect(-6, -12, 12, 14);
        ctx.strokeStyle = '#ff5d8f'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(2, -18); ctx.lineTo(8, -28); ctx.stroke();
      }
      if (it.landed) {
        ctx.font = 'bold 12px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = spec.color;
        ctx.fillText(spec.label, 0, -34);
      }
      ctx.restore();
    }
  }

  drawParticles(ctx, game) {
    for (const p of game.fx.particles) {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = a;
      if (p.kind === 'flash') {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'coin') {
        // A gold coin, rimmed darker, spinning as it falls.
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#8a5a00';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size - 1.5, 0, Math.PI * 2); ctx.stroke();
      } else if (p.kind === 'dust') {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  drawTexts(ctx, game) {
    ctx.textAlign = 'center';
    for (const t of game.fx.texts) {
      ctx.globalAlpha = clamp(t.life / t.max, 0, 1);
      ctx.font = 'bold 22px Arial, sans-serif';
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  // ---- HUD: health, names, round pips, timer, meter
  drawHUD(ctx, game) {
    const { p1, p2 } = game;
    ctx.textAlign = 'left';
    this.healthBar(ctx, 40, 26, 480, 26, p1, false);
    this.healthBar(ctx, VIEW.w - 40 - 480, 26, 480, 26, p2, true);
    // Names + round pips.
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText(p1.def.name, 44, 78);
    ctx.textAlign = 'right';
    ctx.fillText(p2.def.name, VIEW.w - 44, 78);
    ctx.textAlign = 'left';
    this.pips(ctx, 44, 88, p1.roundsWon);
    this.pips(ctx, VIEW.w - 44 - 56, 88, p2.roundsWon);
    // CPU tags.
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.fillStyle = '#9fd8ff';
    if (p1.cpu) ctx.fillText('CPU', 44, 112);
    if (p2.cpu) { ctx.textAlign = 'right'; ctx.fillText('CPU', VIEW.w - 44, 112); ctx.textAlign = 'left'; }

    // Timer.
    const t = Math.max(0, Math.ceil(game.timeLeft));
    ctx.fillStyle = '#171224';
    ctx.beginPath(); ctx.arc(VIEW.w / 2, 52, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.cream; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(VIEW.w / 2, 52, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = t <= 10 ? '#ff6b6b' : PALETTE.cream;
    ctx.font = 'bold 30px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(t), VIEW.w / 2, 63);
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText(`RONDE ${game.round}`, VIEW.w / 2, 104);

    // Meters: two stages — 100 fills the LV1 special, 200 the LV2 super.
    this.meterBar(ctx, 40, VIEW.h - 42, 300, p1);
    this.meterBar(ctx, VIEW.w - 40 - 300, VIEW.h - 42, 300, p2);

    // Combo counters, under each health bar.
    if (p1.combo >= 2) this.comboTag(ctx, 44, 122, p1, false);
    if (p2.combo >= 2) this.comboTag(ctx, VIEW.w - 44, 122, p2, true);

    // LAPAR! tags: the hungry fighter's comeback is named, with its price.
    if (p1.hungry) this.hungerTag(ctx, 44, 144, false);
    if (p2.hungry) this.hungerTag(ctx, VIEW.w - 44, 144, true);

    // Controls hint, quiet.
    if (game.phase === 'fight') {
      ctx.font = '13px Arial, sans-serif';
      ctx.fillStyle = 'rgba(255,243,214,0.55)';
      ctx.textAlign = 'center';
      ctx.fillText('P1: A/D gerak · W lompat · S tahan (tepat = PARRY) · F jab · G tendang · T lempar · Y ejek · H jurus/super      P2: ←/→ · ↑ · ↓ · K · L · O lempar · P ejek · ; jurus      R ulang · M suara', VIEW.w / 2, VIEW.h - 14);
    }
  }

  hungerTag(ctx, x, y, flip) {
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.fillStyle = '#ff6b35';
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText('LAPAR! +25% SERANG · +50% METER', x, y);
    ctx.textAlign = 'left';
  }

  healthBar(ctx, x, y, w, h, f, flip) {
    // Back plate.
    ctx.fillStyle = 'rgba(23,18,36,0.85)';
    ctx.beginPath();
    ctx.moveTo(x + (flip ? 0 : 10), y);
    ctx.lineTo(x + w - (flip ? 10 : 0), y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();
    // Ghost of recent damage, then the live bar.
    const frac = clamp(f.hp / 100, 0, 1);
    const ghost = clamp(f.ghostHp / 100, 0, 1);
    const barX = flip ? x + w - w * ghost : x;
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(barX + 3, y + 3, Math.max(0, w * ghost - 6), h - 6);
    const liveX = flip ? x + w - w * frac : x;
    ctx.fillStyle = f.hp <= 25 ? PALETTE.hpLow : PALETTE.hpFull;
    ctx.fillRect(liveX + 3, y + 3, Math.max(0, w * frac - 6), h - 6);
    // Low-health pulse.
    if (f.hp <= 25 && f.hp > 0) {
      ctx.globalAlpha = 0.4 + 0.3 * Math.sin(this.time * 6);
      ctx.strokeStyle = PALETTE.hpLow;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
      ctx.globalAlpha = 1;
    }
  }

  pips(ctx, x, y, won) {
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.arc(x + i * 28 + 12, y, 9, 0, Math.PI * 2);
      ctx.fillStyle = i < won ? PALETTE.meter : 'rgba(255,243,214,0.25)';
      ctx.fill();
      ctx.strokeStyle = PALETTE.cream;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  comboTag(ctx, x, y, f, flip) {
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.fillStyle = PALETTE.meter;
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText(`KOMBO x${f.combo}`, x, y);
    ctx.textAlign = 'left';
  }

  meterBar(ctx, x, y, w, f) {
    const frac = clamp(f.meter / 200, 0, 1);
    ctx.fillStyle = 'rgba(23,18,36,0.85)';
    rr(ctx, x, y, w, 14, 7); ctx.fill();
    if (frac > 0) {
      // LV1 half in amber, LV2 half in pink.
      ctx.fillStyle = PALETTE.meter;
      rr(ctx, x + 2, y + 2, Math.max(8, Math.min((w - 4) * frac, (w - 4) / 2)), 10, 5); ctx.fill();
      if (frac > 0.5) {
        ctx.fillStyle = PALETTE.super;
        rr(ctx, x + 2 + (w - 4) / 2, y + 2, Math.max(8, (w - 4) * (frac - 0.5)), 10, 5); ctx.fill();
      }
    }
    // Tick between the two stages.
    ctx.fillStyle = PALETTE.cream;
    ctx.fillRect(x + w / 2 - 1, y - 2, 2, 18);
    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.textAlign = 'left';
    if (f.meter >= 200) { ctx.fillStyle = PALETTE.super; ctx.fillText('SUPER SIAP!', x, y - 6); }
    else if (f.meter >= 100) { ctx.fillStyle = PALETTE.spark; ctx.fillText('JURUS SIAP!', x, y - 6); }
    else { ctx.fillStyle = PALETTE.cream; ctx.fillText('JURUS', x, y - 6); }
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,243,214,0.6)';
    ctx.textAlign = 'right';
    ctx.fillText('LV1 100 · LV2 200', x + w, y - 6);
    ctx.textAlign = 'left';
  }

  // ---- full-screen phases: title, select, intro, round end, match end
  drawScreens(ctx, game) {
    if (game.phase === 'title') this.drawTitle(ctx, game);
    else if (game.phase === 'select') this.drawSelect(ctx, game);
    else if (game.phase === 'intro') {
      this.banner(ctx, game.introText, 84, PALETTE.cream);
      if (game.introSub) this.bannerSub(ctx, game.introSub);
    } else if (game.phase === 'roundEnd') {
      this.banner(ctx, game.roundText, 72, PALETTE.spark);
      this.bannerSub(ctx, 'Tekan ENTER untuk ronde berikutnya');
    } else if (game.phase === 'matchEnd') {
      ctx.fillStyle = 'rgba(23,18,36,0.72)';
      ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      this.banner(ctx, `${game.matchWinner.def.name} MENANG!`, 76, PALETTE.spark);
      this.bannerSub(ctx, `${game.p1.roundsWon} — ${game.p2.roundsWon} · Tekan R untuk main lagi`);
    } else if (game.phase === 'ko') {
      this.banner(ctx, 'K.O.!', 110, '#ff6b6b');
      if (game.koAtCart) this.bannerSub(ctx, 'KO DI DEPAN GEROBAK!');
    }
  }

  banner(ctx, text, size, color) {
    ctx.save();
    ctx.font = `bold ${size}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = color;
    ctx.fillText(text, VIEW.w / 2, 300);
    ctx.restore();
  }

  bannerSub(ctx, text) {
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText(text, VIEW.w / 2, 348);
  }

  // Character select: three cards, one per fighter, with stat bars and the
  // two specials named. P1's cursor is red-orange, P2's is teal.
  drawSelect(ctx, game) {
    ctx.fillStyle = 'rgba(23,18,36,0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.cream;
    ctx.font = 'bold 56px Arial, sans-serif';
    ctx.fillText('PILIH PETARUNG', VIEW.w / 2, 120);
    ctx.font = '19px Arial, sans-serif';
    ctx.fillStyle = PALETTE.meter;
    ctx.fillText('P1: A / D pilih · F konfirmasi      P2: ← / → pilih · K konfirmasi', VIEW.w / 2, 156);

    const cardW = 320, cardH = 330, gap = 40;
    const x0 = (VIEW.w - (cardW * 3 + gap * 2)) / 2;
    FIGHTER_ORDER.forEach((id, i) => {
      const d = FIGHTERS[id];
      const x = x0 + i * (cardW + gap);
      const y = 190;
      const p1Here = game.selP1 === i;
      const p2Here = game.selP2 === i;
      // Card body.
      ctx.fillStyle = 'rgba(23,18,36,0.88)';
      rr(ctx, x, y, cardW, cardH, 14); ctx.fill();
      ctx.lineWidth = p1Here || p2Here ? 4 : 2;
      ctx.strokeStyle = p1Here && p2Here ? '#ff9f7a' : p1Here ? '#ff9f7a' : p2Here ? '#7fd8cd' : 'rgba(255,243,214,0.35)';
      rr(ctx, x, y, cardW, cardH, 14); ctx.stroke();
      // Colour band + name.
      ctx.fillStyle = d.color;
      ctx.fillRect(x, y, cardW, 10);
      ctx.fillStyle = PALETTE.cream;
      ctx.font = 'bold 30px Arial, sans-serif';
      ctx.fillText(d.name, x + cardW / 2, y + 56);
      ctx.font = 'italic 16px Arial, sans-serif';
      ctx.fillStyle = 'rgba(255,243,214,0.8)';
      ctx.fillText(`"${d.tagline}"`, x + cardW / 2, y + 84);
      // Stat bars: speed / reach / power.
      const rows = [['KECEPATAN', d.stats.speed], ['JANGKAUAN', d.stats.reach], ['TENAGA', d.stats.power]];
      rows.forEach(([label, v], r) => {
        const by = y + 116 + r * 30;
        ctx.font = 'bold 14px Arial, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = PALETTE.cream;
        ctx.fillText(label, x + 24, by);
        for (let s = 0; s < 5; s++) {
          ctx.fillStyle = s < v ? d.color : 'rgba(255,243,214,0.2)';
          ctx.fillRect(x + 150 + s * 30, by - 12, 24, 14);
        }
        ctx.textAlign = 'center';
      });
      // Special + super, named.
      ctx.font = 'bold 16px Arial, sans-serif';
      ctx.fillStyle = PALETTE.meter;
      ctx.fillText(`JURUS LV1: ${d.specialName}`, x + cardW / 2, y + 226);
      ctx.fillStyle = PALETTE.super;
      ctx.fillText(`SUPER LV2: ${d.superName}`, x + cardW / 2, y + 254);
      // Cursor tags.
      ctx.font = 'bold 18px Arial, sans-serif';
      if (p1Here) { ctx.fillStyle = '#ff9f7a'; ctx.fillText(game.selP1Done ? 'P1 SIAP' : '◀ P1 ▶', x + cardW / 2, y + 296); }
      if (p2Here) { ctx.fillStyle = '#7fd8cd'; ctx.fillText(game.selP2Done ? 'P2 SIAP' : '◀ P2 ▶', x + cardW / 2, y + (p1Here ? 318 : 296)); }
    });
    ctx.font = '15px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,243,214,0.7)';
    ctx.fillText('ENTER — mulai dengan pilihan sekarang · Tanpa lawan? Diam 6 detik, CPU mengambil alih', VIEW.w / 2, 640);
  }

  drawTitle(ctx, game) {
    ctx.fillStyle = 'rgba(23,18,36,0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.cream;
    ctx.font = 'bold 92px Arial, sans-serif';
    ctx.fillText('DUEL PASAR SENJA', VIEW.w / 2, 168);
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillStyle = PALETTE.meter;
    ctx.fillText('Sate vs Bakso vs Es Teh — Pasar Senja, 21.00', VIEW.w / 2, 212);
    ctx.font = '17px Arial, sans-serif';
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText('LOMPAT · LEMPAR · PARRY · LAPAR · TAUNT · JATUHAN GEROBAK · KOMBO x3 · COUNTER-HIT · JURUS LV1 · SUPER LV2 — Best of 3, 60 detik', VIEW.w / 2, 252);
    ctx.font = 'bold 19px Arial, sans-serif';
    ctx.fillStyle = game.difficulty === 'serius' ? '#ff9f7a' : PALETTE.meter;
    ctx.fillText(`CPU: [1] SANTAI   [2] SERIUS — sekarang: ${game.difficulty.toUpperCase()}`, VIEW.w / 2, 284);

    // Controls, two columns.
    ctx.font = 'bold 17px Arial, sans-serif';
    ctx.fillStyle = '#ff9f7a';
    ctx.fillText('PEMAIN 1 — PILIH PETARUNG', 400, 320);
    ctx.fillStyle = '#7fd8cd';
    ctx.fillText('PEMAIN 2 — PILIH PETARUNG', 880, 320);
    ctx.font = '16px Arial, sans-serif';
    ctx.fillStyle = PALETTE.cream;
    const p1lines = ['A / D — gerak · pilih', 'W — lompat · G di udara = tendangan', 'S — tahan · tepat sebelum pukulan = PARRY', 'F — jab · konfirmasi', 'G — tendang', 'T — lempar (kalahkan blok)', 'Y — ejek (+40 meter, 40 frame terbuka)', 'H — jurus / super'];
    const p2lines = ['← / → — gerak · pilih', '↑ — lompat · L di udara = tendangan', '↓ — tahan · tepat sebelum pukulan = PARRY', 'K — jab · konfirmasi', 'L — tendang', 'O — lempar (kalahkan blok)', 'P — ejek (+40 meter, 40 frame terbuka)', '; — jurus / super'];
    p1lines.forEach((s, i) => ctx.fillText(s, 400, 346 + i * 22));
    p2lines.forEach((s, i) => ctx.fillText(s, 880, 346 + i * 22));

    // Start button, pulsing gently.
    const pulse = 1 + 0.03 * Math.sin(this.time * 3);
    ctx.save();
    ctx.translate(VIEW.w / 2, 560);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = PALETTE.p1;
    rr(ctx, -190, -32, 380, 64, 12); ctx.fill();
    ctx.strokeStyle = PALETTE.cream; ctx.lineWidth = 3;
    rr(ctx, -190, -32, 380, 64, 12); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText('MULAI — tekan ENTER', 0, 9);
    ctx.restore();
    ctx.font = '15px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,243,214,0.7)';
    ctx.fillText('Tanpa lawan? Diam 6 detik — CPU mengambil alih petarung yang sepi. R ulang · M suara', VIEW.w / 2, 640);
    void game;
  }
}
