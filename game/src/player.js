// player.js — the survivor: movement, the axe swing, eating, and the
// slow business of staying alive.

import { CONFIG } from './config.js';
import { inPond, nodeNear, fireLightAt } from './world.js';
import { sfx } from './audio.js';
import { spawnBurst, spawnText } from './particles.js';

export function createPlayer() {
  return {
    x: CONFIG.world.width / 2,
    y: CONFIG.world.height / 2,
    vx: 0, vy: 0,
    facing: 1, // -1 left, 1 right
    aimAngle: 0,
    health: CONFIG.player.maxHealth,
    hunger: CONFIG.player.maxHunger,
    swingTimer: 0,
    swingCooldown: 0,
    swingAngle: 0,
    hurtFlash: 0,
    walkPhase: 0,
    moving: false,
    dead: false,
    daysSurvived: 0,
  };
}

export function hurtPlayer(player, amount, fromX, fromY) {
  if (player.dead || player.hurtFlash > 0.25) return;
  player.health -= amount;
  player.hurtFlash = 0.6;
  // A shove away from whatever hit.
  const dx = player.x - fromX;
  const dy = player.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  player.vx += (dx / d) * 260;
  player.vy += (dy / d) * 260;
  sfx.hurt();
  if (player.health <= 0) {
    player.health = 0;
    player.dead = true;
  }
}

export function eatBerry(player, inv) {
  if (inv.berries <= 0) return false;
  if (player.hunger >= CONFIG.player.maxHunger && player.health >= CONFIG.player.maxHealth) return false;
  inv.berries -= 1;
  player.hunger = Math.min(CONFIG.player.maxHunger, player.hunger + CONFIG.gather.berryHunger);
  player.health = Math.min(CONFIG.player.maxHealth, player.health + CONFIG.gather.berryHeal);
  sfx.eat();
  return true;
}

function clampToWorld(p) {
  const m = 26;
  p.x = Math.max(m, Math.min(CONFIG.world.width - m, p.x));
  p.y = Math.max(m, Math.min(CONFIG.world.height - m, p.y));
}

// One frame of the player. Returns events the main loop turns into
// particles and floating text.
export function updatePlayer(player, inv, world, cycle, input, dt, now, particles) {
  const events = [];
  if (player.dead) return events;

  // Movement.
  const mv = input.move;
  const inWater = inPond(world, player.x, player.y);
  const speed = CONFIG.player.speed * (inWater ? 0.55 : 1);
  const targetVx = mv.x * speed;
  const targetVy = mv.y * speed;
  const accel = 14;
  player.vx += (targetVx - player.vx) * Math.min(1, accel * dt);
  player.vy += (targetVy - player.vy) * Math.min(1, accel * dt);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  clampToWorld(player);
  player.moving = Math.hypot(player.vx, player.vy) > 30;
  if (player.moving) player.walkPhase += dt * 11;
  if (mv.x !== 0) player.facing = mv.x > 0 ? 1 : -1;
  player.aimAngle = Math.atan2(input.mouseWorldY - player.y, input.mouseWorldX - player.x);

  // Hunger and starvation.
  player.hunger -= CONFIG.player.hungerPerSecond * dt;
  if (player.hunger <= 0) {
    player.hunger = 0;
    player.health -= CONFIG.player.starveDamagePerSecond * dt;
    if (player.health <= 0) { player.health = 0; player.dead = true; }
  }
  // Warmth mends wounds near a campfire.
  if (fireLightAt(world, player.x, player.y) > 0 && player.health < CONFIG.player.maxHealth) {
    player.health = Math.min(CONFIG.player.maxHealth, player.health + CONFIG.player.healNearFirePerSecond * dt);
  }

  if (player.hurtFlash > 0) player.hurtFlash -= dt;
  if (player.swingTimer > 0) player.swingTimer -= dt;
  if (player.swingCooldown > 0) player.swingCooldown -= dt;

  // Axe swing: click to chop, mine, pick or fight.
  if (input.clicked && player.swingCooldown <= 0) {
    player.swingTimer = CONFIG.player.swingSeconds;
    player.swingCooldown = CONFIG.player.swingCooldown;
    player.swingAngle = player.aimAngle;
    sfx.swing();
    events.push({ type: 'swing' });
    const hit = tryHit(player, inv, world, now, particles, events);
    if (hit) events.push(hit);
  }
  return events;
}

function tryHit(player, inv, world, now, particles, events) {
  const range = CONFIG.player.swingRange;
  const arc = CONFIG.player.swingArc;
  const px = player.x + Math.cos(player.swingAngle) * 40;
  const py = player.y + Math.sin(player.swingAngle) * 40;

  // Gatherables first: the nearest node inside the swing arc.
  const node = nodeNear(world, px, py, range + 30);
  if (node) {
    const ang = Math.atan2(node.node.y - player.y, node.node.x - player.x);
    let diff = Math.abs(ang - player.swingAngle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < arc) {
      return gatherNode(player, inv, node, now, particles);
    }
  }
  return null;
}

function gatherNode(player, inv, found, now, particles) {
  const { kind, node } = found;
  if (kind === 'tree') {
    node.hits += 1;
    sfx.chop();
    spawnBurst(particles, node.x, node.y - 20, '#a9803e', 8, 130);
    if (node.hits >= CONFIG.gather.treeHits) {
      node.alive = false;
      inv.wood += CONFIG.gather.treeYieldWood;
      inv.gathered += CONFIG.gather.treeYieldWood;
      spawnBurst(particles, node.x, node.y - 30, '#8a6b46', 22, 190);
      spawnText(particles, node.x, node.y - 60, `+${CONFIG.gather.treeYieldWood} wood`, '#ffd27a');
      return { type: 'felled', kind: 'tree' };
    }
    spawnText(particles, node.x, node.y - 60, 'chop…', '#e8dcc0');
    return { type: 'hit', kind: 'tree' };
  }
  if (kind === 'rock') {
    node.hits += 1;
    sfx.mine();
    spawnBurst(particles, node.x, node.y - 10, '#b8bcc4', 8, 130);
    if (node.hits >= CONFIG.gather.rockHits) {
      node.alive = false;
      inv.stone += CONFIG.gather.rockYieldStone;
      inv.gathered += CONFIG.gather.rockYieldStone;
      spawnBurst(particles, node.x, node.y - 10, '#9aa0aa', 20, 180);
      spawnText(particles, node.x, node.y - 50, `+${CONFIG.gather.rockYieldStone} stone`, '#dfe6ee');
      return { type: 'felled', kind: 'rock' };
    }
    spawnText(particles, node.x, node.y - 50, 'crack…', '#e8dcc0');
    return { type: 'hit', kind: 'rock' };
  }
  // Bush: berries come off with one swing.
  node.berries = 0;
  node.regrowAt = now + CONFIG.gather.bushRegrowSeconds;
  inv.berries += CONFIG.gather.bushYieldBerries;
  inv.gathered += CONFIG.gather.bushYieldBerries;
  sfx.pickup();
  spawnBurst(particles, node.x, node.y - 14, '#e85d75', 10, 110);
  spawnText(particles, node.x, node.y - 40, `+${CONFIG.gather.bushYieldBerries} berries`, '#ff9db1');
  return { type: 'picked', kind: 'bush' };
}

// The axe also hurts creatures: called by main.js after the swing,
// because creatures live outside this module.
export function axeHitCreature(player, creature) {
  const d = Math.hypot(creature.x - player.x, creature.y - player.y);
  if (d > CONFIG.player.swingRange + creature.radius) return false;
  const ang = Math.atan2(creature.y - player.y, creature.x - player.x);
  let diff = Math.abs(ang - player.swingAngle);
  if (diff > Math.PI) diff = Math.PI * 2 - diff;
  if (diff > CONFIG.player.swingArc) return false;
  creature.hp -= CONFIG.player.axeDamage;
  const kb = 220;
  creature.vx += (Math.cos(ang) * kb);
  creature.vy += (Math.sin(ang) * kb);
  return true;
}
