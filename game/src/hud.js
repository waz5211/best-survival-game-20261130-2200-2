// hud.js — the interface in the same painted style as the world: bars,
// the day dial, inventory slots, crafting hints and the title, pause,
// game-over and win screens.

import { CONFIG } from './config.js';
import { clockLabel, isNight } from './cycle.js';
import { RECIPES, costText, canAfford } from './crafting.js';

const PANEL = 'rgba(18, 24, 16, 0.72)';
const ACCENT = '#ffcf5c';
const INK = '#f4ead2';

function panel(ctx, x, y, w, h, radius) {
  ctx.fillStyle = PANEL;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius || 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 234, 210, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.max(0, Math.min(1, frac))), h - 4, (h - 4) / 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 8, y + h / 2 + 4);
}

export function drawHUD(ctx, game) {
  const { player, inv, cycle, creatures } = game;
  const W = CONFIG.canvas.width;

  // Top-left: health and hunger.
  panel(ctx, 14, 12, 250, 64, 12);
  bar(ctx, 24, 22, 230, 18, player.health / CONFIG.player.maxHealth, '#d94f3d', `Health ${Math.ceil(player.health)}`);
  bar(ctx, 24, 46, 230, 18, player.hunger / CONFIG.player.maxHunger, '#e8a13c', `Hunger ${Math.ceil(player.hunger)}`);
  if (player.hunger < 25) {
    ctx.fillStyle = '#ff8a7a';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.fillText('Starving — eat berries (Q)', 24, 88);
  }

  // Top-centre: day and clock dial.
  const cx = W / 2;
  panel(ctx, cx - 110, 12, 220, 64, 12);
  ctx.fillStyle = INK;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${cycle.day} of ${CONFIG.goalDays}`, cx, 34);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = isNight(cycle) ? '#b9a8e8' : ACCENT;
  ctx.fillText(`${isNight(cycle) ? 'Night' : 'Day'} · ${clockLabel(cycle)}`, cx, 56);
  // Dial arc showing the day's progress.
  const len = CONFIG.cycle.daySeconds + CONFIG.cycle.nightSeconds;
  const prog = cycle.time / len;
  ctx.strokeStyle = 'rgba(244,234,210,0.3)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx + 96, 44, 7, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
  ctx.strokeStyle = isNight(cycle) ? '#8a7ab8' : ACCENT;
  ctx.stroke();
  ctx.fillStyle = isNight(cycle) ? '#8a7ab8' : ACCENT;
  ctx.beginPath();
  ctx.arc(cx + 96, 44, 3, 0, Math.PI * 2);
  ctx.fill();

  // Top-right: score tally.
  panel(ctx, W - 214, 12, 200, 64, 12);
  ctx.fillStyle = INK;
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Gathered: ${inv.gathered}`, W - 202, 34);
  ctx.fillText(`Crafted: ${inv.crafted}`, W - 202, 54);
  ctx.fillText(`Driven off: ${game.drivenOff}`, W - 202, 70 - 2);
  // Bottom-centre: inventory.
  const slots = [
    { dot: '#a9803e', name: 'Wood', count: inv.wood },
    { dot: '#9aa0aa', name: 'Stone', count: inv.stone },
    { dot: '#e85d75', name: 'Berries', count: inv.berries },
    { dot: '#ffcf5c', name: 'Torch', count: inv.torch ? 1 : inv.torches },
  ];
  const slotW = 86;
  const totalW = slots.length * slotW + (slots.length - 1) * 8;
  let sx = (W - totalW) / 2;
  const sy = CONFIG.canvas.height - 62;
  for (const s of slots) {
    panel(ctx, sx, sy, slotW, 50, 10);
    ctx.fillStyle = s.dot;
    ctx.beginPath();
    ctx.arc(sx + slotW / 2, sy + 16, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${s.name} ×${s.count}`, sx + slotW / 2, sy + 42);
    sx += slotW + 8;
  }

  // Bottom-right: crafting recipes with keys.
  let ry = CONFIG.canvas.height - 128;
  panel(ctx, W - 258, ry - 8, 244, 122, 12);
  ctx.fillStyle = INK;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Craft — press the key', W - 246, ry + 10);
  ctx.font = '12px Georgia, serif';
  for (const r of RECIPES) {
    ry += 20;
    const ok = canAfford(inv, r);
    ctx.fillStyle = ok ? '#b8f0a0' : 'rgba(244,234,210,0.55)';
    ctx.fillText(`[${r.key}] ${r.name} — ${costText(r)}`, W - 246, ry + 10);
  }
  ctx.fillStyle = 'rgba(244,234,210,0.75)';
  ctx.font = '12px Georgia, serif';
  ctx.fillText('Q eat berry · M mute · P pause', W - 246, ry + 32);

  // Danger banner at night.
  if (isNight(cycle) && creatures.some((c) => c.kind === 'wolf')) {
    ctx.fillStyle = '#ff5d5d';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('! Gloomfangs hunt in the dark — stay near firelight!', W / 2, 96);
  }

  // Objective line, first day only.
  if (cycle.day === 1 && cycle.time < 20) {
    ctx.fillStyle = INK;
    ctx.font = '15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Gather wood, stone and berries — then build a campfire before nightfall.', W / 2, 118);
  }

  // Low-health vignette.
  if (player.health < 30 && !player.dead) {
    const pulse = 0.12 + 0.08 * Math.sin(Date.now() / 200);
    const grad = ctx.createRadialGradient(W / 2, CONFIG.canvas.height / 2, 200, W / 2, CONFIG.canvas.height / 2, 520);
    grad.addColorStop(0, 'rgba(200,0,0,0)');
    grad.addColorStop(1, `rgba(200,0,0,${pulse})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, CONFIG.canvas.height);
  }
  if (player.hurtFlash > 0) {
    ctx.fillStyle = `rgba(255, 40, 30, ${Math.min(0.22, player.hurtFlash * 0.3)})`;
    ctx.fillRect(0, 0, W, CONFIG.canvas.height);
  }
}

function bigScreen(ctx, title, lines, accent) {
  const W = CONFIG.canvas.width;
  const H = CONFIG.canvas.height;
  ctx.fillStyle = 'rgba(10, 14, 10, 0.78)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = accent || ACCENT;
  ctx.font = 'bold 54px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, W / 2, H / 2 - 90);
  ctx.fillStyle = INK;
  ctx.font = '19px Georgia, serif';
  let y = H / 2 - 40;
  for (const line of lines) {
    ctx.fillText(line, W / 2, y);
    y += 30;
  }
}

export function drawTitle(ctx, game) {
  const W = CONFIG.canvas.width;
  const H = CONFIG.canvas.height;
  // Painted backdrop: dusk gradient + silhouetted pines.
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#2c3a5e');
  grad.addColorStop(0.55, '#7a5a6e');
  grad.addColorStop(1, '#e8a35c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#1d2b1e';
  for (let i = 0; i < 26; i++) {
    const x = (i * 53) % (W + 40) - 20;
    const h = 140 + ((i * 37) % 130);
    ctx.beginPath();
    ctx.moveTo(x - 34, H);
    ctx.lineTo(x, H - h);
    ctx.lineTo(x + 34, H);
    ctx.closePath();
    ctx.fill();
  }
  // Rising moon.
  ctx.fillStyle = '#f4ead2';
  ctx.beginPath();
  ctx.arc(W - 200, 130, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(244, 234, 210, 0.25)';
  ctx.beginPath();
  ctx.arc(W - 200, 130, 62, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcf5c';
  ctx.font = 'bold 72px Georgia, serif';
  ctx.fillText('Emberwild', W / 2, 190);
  ctx.fillStyle = INK;
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('Survive the Hollow Wood', W / 2, 232);
  ctx.font = '18px Georgia, serif';
  const lines = [
    `Survive ${CONFIG.goalDays} nights. Gather by day, keep the fire lit by night.`,
    '',
    'WASD / arrows — move      Mouse — aim & swing your axe',
    'Click a tree to chop · a rock to mine · a berry bush to pick',
    '[1] Campfire (5 wood · 3 stone)   [2] Torch (2 wood)   [3] Spike fence (4 wood)',
    'Q — eat a berry      P — pause      M — mute',
    '',
    'Gloomfangs hunt after dark. They will not step into firelight.',
  ];
  let y = 300;
  for (const line of lines) {
    ctx.fillText(line, W / 2, y);
    y += 30;
  }
  const pulse = 0.7 + 0.3 * Math.sin(Date.now() / 350);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffcf5c';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('Click to begin', W / 2, y + 40);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(244,234,210,0.6)';
  ctx.font = '13px Georgia, serif';
  ctx.fillText('An original game — no part of it is copied from another game.', W / 2, H - 24);
}

export function drawPaused(ctx) {
  bigScreen(ctx, 'Paused', ['Take a breath. The wood waits.', '', 'Press P or click to carry on.'], '#f4ead2');
}

export function drawGameOver(ctx, game) {
  bigScreen(ctx, 'The wood claims you', [
    `You survived ${game.cycle.day - 1} night${game.cycle.day - 1 === 1 ? '' : 's'} and gathered ${game.inv.gathered} things.`,
    `Gloomfangs driven off: ${game.drivenOff} · Fires built: ${game.inv.firesBuilt}`,
    '',
    'Press R to try again.',
  ], '#ff8a7a');
}

export function drawWin(ctx, game) {
  bigScreen(ctx, 'Dawn of the sixth day', [
    `You survived all ${CONFIG.goalDays} nights in the Hollow Wood.`,
    `Gathered ${game.inv.gathered} · Crafted ${game.inv.crafted} · Driven off ${game.drivenOff}`,
    '',
    'The wood is yours now. Press R to play again.',
  ], '#b8f0a0');
}
