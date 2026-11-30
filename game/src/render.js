// render.js — everything the world looks like: ground, water, trees,
// creatures, the survivor, firelight and the dark. One art style,
// drawn with canvas shapes only.

import { CONFIG } from './config.js';
import { darkness } from './cycle.js';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixColor(c1, c2, t) {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  return `rgb(${r},${g},${b})`;
}

const GRASS_DAY = [93, 138, 74];
const GRASS_NIGHT = [26, 44, 32];
const DIRT = [138, 107, 70];

let veilCanvas = null;

export function drawWorld(ctx, world, cycle, cam, now, player) {
  const dark = darkness(cycle);
  const W = CONFIG.canvas.width;
  const H = CONFIG.canvas.height;

  // Ground.
  ctx.fillStyle = mixColor(GRASS_DAY, GRASS_NIGHT, dark);
  ctx.fillRect(0, 0, W, H);

  // A worn dirt clearing around the spawn, and a path of trampled grass.
  ctx.fillStyle = mixColor(DIRT, [52, 44, 34], dark);
  ctx.beginPath();
  ctx.ellipse(
    CONFIG.world.width / 2 - cam.x, CONFIG.world.height / 2 - cam.y,
    190, 150, 0, 0, Math.PI * 2,
  );
  ctx.fill();

  drawPonds(ctx, world, cam, dark, now);
  drawGrassTufts(ctx, world, cam, dark, now);
  drawFlowers(ctx, world, cam, dark, now);

  // Everything with a position, drawn back to front by y.
  const items = [];
  for (const t of world.trees) if (t.alive) items.push({ y: t.y, draw: () => drawTree(ctx, t, cam, dark, now) });
  for (const t of world.stumps) items.push({ y: t.y, draw: () => drawStump(ctx, t, cam, dark) });
  for (const r of world.rocks) if (r.alive) items.push({ y: r.y, draw: () => drawRock(ctx, r, cam, dark) });
  for (const b of world.bushes) items.push({ y: b.y, draw: () => drawBush(ctx, b, cam, dark, now) });
  for (const f of world.fences) items.push({ y: f.y, draw: () => drawFence(ctx, f, cam, dark) });
  for (const f of world.fires) items.push({ y: f.y, draw: () => drawCampfire(ctx, f, cam, dark, now) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();

  drawWorldEdge(ctx, cam);
}

function drawPonds(ctx, world, cam, dark, now) {
  for (const p of world.ponds) {
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    ctx.fillStyle = mixColor([63, 109, 142], [18, 32, 48], dark);
    ctx.beginPath();
    ctx.ellipse(x, y, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    // Shimmering rings.
    ctx.strokeStyle = `rgba(200, 225, 255, ${0.25 - dark * 0.15})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const ph = (now * 0.4 + i * 0.7) % 1;
      ctx.beginPath();
      ctx.ellipse(x, y, p.rx * ph * 0.8, p.ry * ph * 0.8, 0, 0, Math.PI * 2);
      ctx.globalAlpha = (1 - ph) * 0.5;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

function drawGrassTufts(ctx, world, cam, dark, now) {
  ctx.strokeStyle = mixColor([74, 116, 56], [22, 38, 28], dark);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const g of world.grass) {
    const x = g.x - cam.x;
    const y = g.y - cam.y;
    if (x < -20 || x > CONFIG.canvas.width + 20 || y < -20 || y > CONFIG.canvas.height + 20) continue;
    const sway = Math.sin(now * 1.3 + g.phase) * 2;
    ctx.moveTo(x, y);
    ctx.lineTo(x + sway - 3, y - 9);
    ctx.moveTo(x, y);
    ctx.lineTo(x + sway, y - 12);
    ctx.moveTo(x, y);
    ctx.lineTo(x + sway + 3, y - 9);
  }
  ctx.stroke();
}

function drawFlowers(ctx, world, cam, dark, now) {
  for (const f of world.flowers) {
    const x = f.x - cam.x;
    const y = f.y - cam.y;
    if (x < -10 || x > CONFIG.canvas.width + 10 || y < -10 || y > CONFIG.canvas.height + 10) continue;
    const bob = Math.sin(now * 2 + f.phase) * 1.5;
    ctx.fillStyle = mixColor([232, 162, 192], [90, 70, 100], dark);
    ctx.beginPath();
    ctx.arc(x, y + bob - 4, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(x, y + bob - 4, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTree(ctx, t, cam, dark, now) {
  const x = t.x - cam.x;
  const y = t.y - cam.y;
  const s = t.scale;
  const sway = Math.sin(now * 0.9 + t.sway) * 3 * s;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + 4, 26 * s, 9 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // Trunk.
  ctx.fillStyle = mixColor([122, 84, 50], [52, 38, 26], dark);
  ctx.fillRect(x - 5 * s, y - 26 * s, 10 * s, 28 * s);
  if (t.kind === 'pine') {
    const greens = [[46, 96, 52], [58, 116, 62], [38, 82, 46]];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = mixColor(greens[i], [18, 36, 26], dark);
      ctx.beginPath();
      ctx.moveTo(x + sway * (i + 1) / 3 - 30 * s + i * 6 * s, y - (18 + i * 18) * s);
      ctx.lineTo(x + sway * (i + 1) / 3, y - (58 + i * 18) * s);
      ctx.lineTo(x + sway * (i + 1) / 3 + 30 * s - i * 6 * s, y - (18 + i * 18) * s);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = mixColor([84, 128, 58], [26, 46, 30], dark);
    ctx.beginPath();
    ctx.arc(x + sway - 14 * s, y - 40 * s, 20 * s, 0, Math.PI * 2);
    ctx.arc(x + sway + 14 * s, y - 40 * s, 20 * s, 0, Math.PI * 2);
    ctx.arc(x + sway, y - 58 * s, 24 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mixColor([106, 150, 72], [34, 58, 38], dark);
    ctx.beginPath();
    ctx.arc(x + sway - 6 * s, y - 52 * s, 12 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Chop marks.
  if (t.hits > 0) {
    ctx.fillStyle = '#e8dcc0';
    for (let i = 0; i < t.hits; i++) {
      ctx.fillRect(x - 6 * s + i * 4 * s, y - 12 * s + i * 3 * s, 3, 3);
    }
  }
}

function drawStump(ctx, t, cam, dark) {
  const x = t.x - cam.x;
  const y = t.y - cam.y;
  ctx.fillStyle = mixColor([122, 84, 50], [52, 38, 26], dark);
  ctx.beginPath();
  ctx.ellipse(x, y, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = mixColor([178, 138, 92], [80, 62, 44], dark);
  ctx.beginPath();
  ctx.ellipse(x, y - 2, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawRock(ctx, r, cam, dark) {
  const x = r.x - cam.x;
  const y = r.y - cam.y;
  const s = r.scale;
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.ellipse(x, y + 6, 22 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = mixColor([158, 164, 172], [62, 66, 76], dark);
  ctx.beginPath();
  ctx.moveTo(x - 20 * s, y + 4);
  ctx.lineTo(x - 12 * s, y - 18 * s);
  ctx.lineTo(x + 8 * s, y - 22 * s);
  ctx.lineTo(x + 20 * s, y + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mixColor([196, 202, 210], [92, 96, 108], dark);
  ctx.beginPath();
  ctx.moveTo(x - 12 * s, y - 18 * s);
  ctx.lineTo(x + 8 * s, y - 22 * s);
  ctx.lineTo(x + 2 * s, y - 6 * s);
  ctx.closePath();
  ctx.fill();
  if (r.hits > 0) {
    ctx.strokeStyle = '#e8dcc0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 12);
    ctx.lineTo(x + 4, y - 4);
    ctx.moveTo(x + 2, y - 14);
    ctx.lineTo(x - 4, y - 2);
    ctx.stroke();
  }
}

function drawBush(ctx, b, cam, dark, now) {
  const x = b.x - cam.x;
  const y = b.y - cam.y;
  const s = b.scale;
  const sway = Math.sin(now * 1.6 + b.x) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.beginPath();
  ctx.ellipse(x, y + 4, 20 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = mixColor([52, 102, 52], [20, 40, 26], dark);
  ctx.beginPath();
  ctx.arc(x + sway - 10 * s, y - 8 * s, 12 * s, 0, Math.PI * 2);
  ctx.arc(x + sway + 10 * s, y - 8 * s, 12 * s, 0, Math.PI * 2);
  ctx.arc(x + sway, y - 16 * s, 14 * s, 0, Math.PI * 2);
  ctx.fill();
  if (b.berries > 0) {
    ctx.fillStyle = mixColor([232, 93, 117], [150, 60, 80], dark);
    for (let i = 0; i < b.berries; i++) {
      const bx = x + sway + [-12, 0, 12, -5, 7][i % 5] * s;
      const by = y - [10, 16, 10, 6, 18][i % 5] * s;
      ctx.beginPath();
      ctx.arc(bx, by, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFence(ctx, f, cam, dark) {
  const x = f.x - cam.x;
  const y = f.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(f.angle);
  ctx.fillStyle = mixColor([178, 134, 78], [96, 74, 44], dark);
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 14 - 4, 12);
    ctx.lineTo(i * 14, -20);
    ctx.lineTo(i * 14 + 4, 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillRect(-24, 2, 48, 6);
  ctx.restore();
}

function drawCampfire(ctx, f, cam, dark, now) {
  const x = f.x - cam.x;
  const y = f.y - cam.y;
  const flick = Math.sin(now * 11 + f.flicker) * 2 + Math.sin(now * 23 + f.flicker * 2) * 1.2;
  // Stone ring.
  ctx.fillStyle = mixColor([140, 146, 152], [60, 62, 68], dark);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 18, y + Math.sin(a) * 8, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = mixColor([96, 64, 38], [44, 30, 20], dark);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 2);
  ctx.lineTo(x + 12, y - 4);
  ctx.moveTo(x - 12, y - 4);
  ctx.lineTo(x + 12, y + 2);
  ctx.stroke();
  // Flame.
  const h = 22 + flick;
  const grad = ctx.createRadialGradient(x, y - 10, 2, x, y - 10, 26);
  grad.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
  grad.addColorStop(0.5, 'rgba(255, 140, 50, 0.75)');
  grad.addColorStop(1, 'rgba(255, 80, 20, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(x, y - 12, 14, h, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.moveTo(x - 5, y - 6);
  ctx.quadraticCurveTo(x + flick * 0.4, y - 26, x + 2, y - 12);
  ctx.quadraticCurveTo(x + 4, y - 4, x + 5, y - 6);
  ctx.closePath();
  ctx.fill();
}

function drawWorldEdge(ctx, cam) {
  // A soft dark border where the world ends, so the edge reads.
  const m = 30;
  ctx.strokeStyle = 'rgba(20, 30, 18, 0.5)';
  ctx.lineWidth = 6;
  ctx.strokeRect(-cam.x - 3, -cam.y - 3, CONFIG.world.width + 6, CONFIG.world.height + 6);
}

// ---- creatures and the player ----

export function drawCreature(ctx, c, cam, dark) {
  const x = c.x - cam.x;
  const y = c.y - cam.y;
  const bob = Math.sin(c.walkPhase) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (c.kind === 'boar') {
    const body = mixColor([176, 137, 84], [74, 58, 40], dark);
    const darkFur = mixColor([120, 88, 52], [50, 40, 28], dark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(x, y + bob * 0.3, 20, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // Bristly back.
    ctx.fillStyle = darkFur;
    ctx.beginPath();
    ctx.ellipse(x, y - 6 + bob * 0.3, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Snout and tusks.
    const dir = c.vx >= 0 ? 1 : -1;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x + dir * 18, y - 2, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2e6c8';
    ctx.beginPath();
    ctx.moveTo(x + dir * 22, y + 2);
    ctx.lineTo(x + dir * 26, y - 6);
    ctx.lineTo(x + dir * 24, y + 4);
    ctx.closePath();
    ctx.fill();
    // Eye.
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(x + dir * 16, y - 5, 2, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    ctx.strokeStyle = darkFur;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = -1; i <= 1; i += 2) {
      ctx.moveTo(x + i * 10, y + 8);
      ctx.lineTo(x + i * 10 + Math.sin(c.walkPhase + i) * 4, y + 16);
    }
    ctx.stroke();
  } else {
    // Gloomfang: a lean grey-violet wolf with glowing eyes.
    // Kept lighter than the night itself, so it reads in the dark.
    const fur = mixColor([122, 112, 158], [88, 82, 116], dark);
    const belly = mixColor([168, 160, 196], [112, 106, 142], dark);
    ctx.fillStyle = fur;
    ctx.beginPath();
    ctx.ellipse(x, y + bob * 0.3, 19, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    const dir = c.vx >= 0 ? 1 : -1;
    // Tail.
    ctx.strokeStyle = fur;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - dir * 18, y - 2);
    ctx.quadraticCurveTo(x - dir * 28, y - 10 + Math.sin(c.walkPhase) * 3, x - dir * 24, y - 16);
    ctx.stroke();
    // Head with ears.
    ctx.fillStyle = fur;
    ctx.beginPath();
    ctx.arc(x + dir * 16, y - 4, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + dir * 12, y - 10);
    ctx.lineTo(x + dir * 10, y - 20);
    ctx.lineTo(x + dir * 17, y - 12);
    ctx.closePath();
    ctx.fill();
    // Snout.
    ctx.fillStyle = belly;
    ctx.beginPath();
    ctx.ellipse(x + dir * 24, y - 2, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Glowing eyes — the thing you see first at night.
    ctx.fillStyle = '#ff5d5d';
    ctx.beginPath();
    ctx.arc(x + dir * 18, y - 7, 3, 0, Math.PI * 2);
    ctx.arc(x + dir * 12, y - 8, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 93, 93, 0.45)';
    ctx.beginPath();
    ctx.arc(x + dir * 18, y - 7, 11, 0, Math.PI * 2);
    ctx.arc(x + dir * 12, y - 8, 8, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    ctx.strokeStyle = belly;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = -1; i <= 1; i += 2) {
      ctx.moveTo(x + i * 9, y + 6);
      ctx.lineTo(x + i * 9 + Math.sin(c.walkPhase + i * 2) * 4, y + 14);
    }
    ctx.stroke();
  }

  // Health bar when hurt, and a white flash on hit.
  if (c.hp < (c.kind === 'wolf' ? CONFIG.creatures.wolf.hp : CONFIG.creatures.boar.hp)) {
    const max = c.kind === 'wolf' ? CONFIG.creatures.wolf.hp : CONFIG.creatures.boar.hp;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 16, y - 30, 32, 5);
    ctx.fillStyle = '#ff5d5d';
    ctx.fillRect(x - 16, y - 30, 32 * Math.max(0, c.hp / max), 5);
  }
  if (c.flash > 0) {
    ctx.globalAlpha = Math.min(0.7, c.flash * 2);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

export function drawPlayer(ctx, player, inv, cam, dark, now) {
  const x = player.x - cam.x;
  const y = player.y - cam.y;
  if (player.dead) {
    // Fallen survivor.
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(1.4);
    drawSurvivorBody(ctx, player, inv, dark, now, true);
    ctx.restore();
    return;
  }
  const bob = player.moving ? Math.sin(player.walkPhase) * 2 : Math.sin(now * 2) * 1;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y + 14, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  drawSurvivorBody(ctx, player, inv, dark, now, false, x, y + bob * 0.4);
  // Axe swing arc.
  if (player.swingTimer > 0) {
    const prog = 1 - player.swingTimer / CONFIG.player.swingSeconds;
    const a0 = player.swingAngle - 1.1 + prog * 2.2;
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, 52, a0 - 0.5, a0 + 0.5);
    ctx.stroke();
    // Axe head at the arc's tip.
    const ax = x + Math.cos(a0) * 52;
    const ay = y + Math.sin(a0) * 52;
    ctx.fillStyle = '#cfd6de';
    ctx.beginPath();
    ctx.arc(ax, ay, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hurt flash.
  if (player.hurtFlash > 0) {
    ctx.globalAlpha = Math.min(0.5, player.hurtFlash);
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawSurvivorBody(ctx, player, inv, dark, now, fallen, x, y) {
  if (fallen) {
    // Simple fallen pose drawn at the origin by the caller.
    ctx.fillStyle = mixColor([96, 74, 52], [44, 34, 26], dark);
    ctx.fillRect(-16, -6, 32, 12);
    ctx.fillStyle = mixColor([232, 196, 150], [120, 100, 84], dark);
    ctx.beginPath();
    ctx.arc(20, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const facing = player.facing;
  // Legs.
  const legSwing = player.moving ? Math.sin(player.walkPhase) * 5 : 0;
  ctx.strokeStyle = mixColor([74, 58, 44], [34, 28, 22], dark);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 4, y + 2);
  ctx.lineTo(x - 4 + legSwing, y + 14);
  ctx.moveTo(x + 4, y + 2);
  ctx.lineTo(x + 4 - legSwing, y + 14);
  ctx.stroke();
  // Cloak body, with a pale rim so the survivor reads against grass,
  // dirt and water alike.
  ctx.fillStyle = mixColor([122, 84, 52], [56, 40, 28], dark);
  ctx.beginPath();
  ctx.moveTo(x - 11, y + 12);
  ctx.quadraticCurveTo(x - 13, y - 8, x, y - 12);
  ctx.quadraticCurveTo(x + 13, y - 8, x + 11, y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 234, 210, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Belt.
  ctx.fillStyle = mixColor([232, 196, 120], [110, 92, 60], dark);
  ctx.fillRect(x - 10, y + 2, 20, 3);
  // Head with hood.
  ctx.fillStyle = mixColor([232, 196, 150], [120, 100, 84], dark);
  ctx.beginPath();
  ctx.arc(x, y - 18, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = mixColor([96, 66, 40], [46, 32, 22], dark);
  ctx.beginPath();
  ctx.arc(x, y - 20, 10, Math.PI, 0);
  ctx.fill();
  // Eyes look where the mouse points.
  const lookX = Math.cos(player.aimAngle) * 2;
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(x - 3 + lookX, y - 18, 1.4, 0, Math.PI * 2);
  ctx.arc(x + 3 + lookX, y - 18, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // Torch in hand, when lit.
  if (inv.torch) {
    const tx = x + facing * 14;
    const ty = y - 2;
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tx, ty + 8);
    ctx.lineTo(tx, ty - 6);
    ctx.stroke();
    const grad = ctx.createRadialGradient(tx, ty - 10, 1, tx, ty - 10, 14);
    grad.addColorStop(0, 'rgba(255, 210, 110, 0.95)');
    grad.addColorStop(1, 'rgba(255, 120, 30, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(tx, ty - 10, 13, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- light and weather overlays ----

export function drawLighting(ctx, world, cycle, cam, player, inv) {
  const dark = darkness(cycle);
  if (dark <= 0.02 && world.fires.length === 0 && !inv.torch) return;
  const W = CONFIG.canvas.width;
  const H = CONFIG.canvas.height;

  // Night veil, reused across frames.
  if (!veilCanvas || veilCanvas.width !== W || veilCanvas.height !== H) {
    veilCanvas = document.createElement('canvas');
    veilCanvas.width = W;
    veilCanvas.height = H;
  }
  const veil = veilCanvas;
  const vctx = veil.getContext('2d');
  vctx.globalCompositeOperation = 'source-over';
  vctx.clearRect(0, 0, W, H);
  vctx.fillStyle = `rgba(8, 12, 34, ${dark * 0.72})`;
  vctx.fillRect(0, 0, W, H);
  // Cut holes of warm light: campfires, the torch, the player at dusk.
  // Holes run a little wider than the light itself, so a gloomfang
  // circling a fire's edge is lit enough to see.
  vctx.globalCompositeOperation = 'destination-out';
  const holes = [];
  for (const f of world.fires) {
    holes.push({ x: f.x - cam.x, y: f.y - cam.y, r: f.lightRadius * 1.3 * (1 + Math.sin(Date.now() / 90 + f.flicker) * 0.03) });
  }
  if (inv.torch) holes.push({ x: player.x - cam.x, y: player.y - cam.y, r: CONFIG.crafting.torch.lightRadius * 1.2 });
  if (dark > 0 && dark < 0.7) holes.push({ x: player.x - cam.x, y: player.y - cam.y, r: 130 });
  for (const h of holes) {
    const grad = vctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.7, 'rgba(0,0,0,0.75)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    vctx.fillStyle = grad;
    vctx.beginPath();
    vctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
    vctx.fill();
  }
  ctx.drawImage(veil, 0, 0);

  // Warm glow tint over the lit areas.
  if (world.fires.length > 0 || inv.torch) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const h of holes) {
      const grad = ctx.createRadialGradient(h.x, h.y, 4, h.x, h.y, h.r * 0.8);
      grad.addColorStop(0, 'rgba(255, 170, 60, 0.10)');
      grad.addColorStop(1, 'rgba(255, 140, 40, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.r * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function drawRain(ctx, cycle, now) {
  if (!cycle.raining) return;
  ctx.strokeStyle = 'rgba(180, 200, 230, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const seed = i * 137.5;
    const x = ((seed + now * 320) % (CONFIG.canvas.width + 40)) - 20;
    const y = ((seed * 1.7 + now * 520) % (CONFIG.canvas.height + 40)) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 14);
  }
  ctx.stroke();
}

export function drawFog(ctx, cycle) {
  if (cycle.fog <= 0.01) return;
  const grad = ctx.createLinearGradient(0, CONFIG.canvas.height * 0.5, 0, CONFIG.canvas.height);
  grad.addColorStop(0, 'rgba(210, 220, 225, 0)');
  grad.addColorStop(1, `rgba(210, 220, 225, ${cycle.fog * 0.35})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CONFIG.canvas.width, CONFIG.canvas.height);
}

export function drawFireflies(ctx, cycle, cam, now) {
  if (darkness(cycle) < 0.5) return;
  ctx.fillStyle = 'rgba(190, 255, 140, 0.8)';
  for (let i = 0; i < 24; i++) {
    const seed = i * 977;
    const wx = ((seed % 2400) + Math.sin(now * 0.7 + i) * 40);
    const wy = ((seed * 1.3 % 1600) + Math.cos(now * 0.5 + i * 2) * 30);
    const x = wx - cam.x;
    const y = wy - cam.y;
    if (x < 0 || x > CONFIG.canvas.width || y < 0 || y > CONFIG.canvas.height) continue;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(now * 2 + i));
    ctx.globalAlpha = tw;
    ctx.beginPath();
    ctx.arc(x, y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Red edge arrows pointing at threats the camera cannot see yet.
export function drawThreatArrows(ctx, creatures, cam, player) {
  const W = CONFIG.canvas.width;
  const H = CONFIG.canvas.height;
  for (const c of creatures) {
    const sx = c.x - cam.x;
    const sy = c.y - cam.y;
    if (sx > -20 && sx < W + 20 && sy > -20 && sy < H + 20) continue;
    // Clamped into the open play area: clear of the top HUD panels, the
    // bottom inventory row, and the crafting panel at bottom-right.
    const cx0 = Math.max(40, Math.min(W - 40, sx));
    let cy = Math.max(95, Math.min(H - 110, sy));
    let cx = cx0;
    if (cy > 560 && cx > 1000) cx = 1000;
    const ang = Math.atan2(sy - cy, sx - cx);
    const dist = Math.round(Math.hypot(c.x - player.x, c.y - player.y) / 100) * 10;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = c.kind === 'wolf' ? '#ff5d5d' : '#ffb347';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${dist}m`, cx, cy + 22);
  }
}
