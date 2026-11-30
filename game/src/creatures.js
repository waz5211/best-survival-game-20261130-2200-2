// creatures.js — the things that want the survivor dead. Two kinds, easy
// to tell apart: thornboars by day, gloomfangs by night.

import { CONFIG } from './config.js';
import { inPond, fireLightAt } from './world.js';
import { sfx } from './audio.js';
import { spawnBurst, spawnText } from './particles.js';

export function createCreatures() {
  return [];
}

function spawnSpot(world, player, minDist) {
  // Somewhere at the map's edge, away from the player.
  for (let tries = 0; tries < 12; tries++) {
    const edge = Math.floor(Math.random() * 4);
    let x;
    let y;
    if (edge === 0) { x = Math.random() * CONFIG.world.width; y = 60; }
    else if (edge === 1) { x = Math.random() * CONFIG.world.width; y = CONFIG.world.height - 60; }
    else if (edge === 2) { x = 60; y = Math.random() * CONFIG.world.height; }
    else { x = CONFIG.world.width - 60; y = Math.random() * CONFIG.world.height; }
    if (Math.hypot(x - player.x, y - player.y) > minDist) return { x, y };
  }
  return { x: 80, y: 80 };
}

export function spawnBoar(list, world, player) {
  const spot = spawnSpot(world, player, 420);
  list.push({
    kind: 'boar', x: spot.x, y: spot.y, vx: 0, vy: 0,
    hp: CONFIG.creatures.boar.hp, radius: 17,
    state: 'wander', stateTimer: 2 + Math.random() * 3,
    wanderAngle: Math.random() * Math.PI * 2,
    attackTimer: 0, walkPhase: Math.random() * 6,
    flash: 0,
  });
}

export function spawnWolf(list, world, player) {
  const spot = spawnSpot(world, player, 480);
  list.push({
    kind: 'wolf', x: spot.x, y: spot.y, vx: 0, vy: 0,
    hp: CONFIG.creatures.wolf.hp, radius: 15,
    state: 'hunt', stateTimer: 0,
    wanderAngle: 0, attackTimer: 0,
    walkPhase: Math.random() * 6, flash: 0,
  });
  if (Math.random() < 0.5) sfx.howl();
}

function steer(c, tx, ty, speed, dt) {
  const dx = tx - c.x;
  const dy = ty - c.y;
  const d = Math.hypot(dx, dy) || 1;
  const wantX = (dx / d) * speed;
  const wantY = (dy / d) * speed;
  c.vx += (wantX - c.vx) * Math.min(1, 6 * dt);
  c.vy += (wantY - c.vy) * Math.min(1, 6 * dt);
}

// One frame for every creature. Returns events for the main loop.
export function updateCreatures(list, world, player, cycle, dt, now, particles) {
  const events = [];
  const night = cycle.time >= CONFIG.cycle.daySeconds;

  for (let i = list.length - 1; i >= 0; i--) {
    const c = list[i];
    if (c.flash > 0) c.flash -= dt;
    if (c.attackTimer > 0) c.attackTimer -= dt;
    c.stateTimer -= dt;

    const distP = Math.hypot(player.x - c.x, player.y - c.y);
    const inWater = inPond(world, c.x, c.y);
    const speedMul = inWater ? 0.6 : 1;

    if (c.kind === 'boar') {
      const cfg = CONFIG.creatures.boar;
      if (c.state === 'wander') {
        steer(c, c.x + Math.cos(c.wanderAngle) * 100, c.y + Math.sin(c.wanderAngle) * 100, cfg.speed * 0.5 * speedMul, dt);
        if (c.stateTimer <= 0) {
          c.wanderAngle = Math.random() * Math.PI * 2;
          c.stateTimer = 2 + Math.random() * 3;
        }
        if (distP < cfg.aggroRadius && !player.dead) { c.state = 'charge'; c.stateTimer = 1.4; }
      } else if (c.state === 'charge') {
        steer(c, player.x, player.y, cfg.chargeSpeed * speedMul, dt);
        if (c.stateTimer <= 0) { c.state = 'wander'; c.stateTimer = 2 + Math.random() * 2; }
      }
      if (distP < cfg.attackRange && c.attackTimer <= 0 && !player.dead) {
        c.attackTimer = cfg.attackCooldown;
        events.push({ type: 'attack', creature: c, damage: cfg.damage });
      }
    } else {
      // Gloomfang: hunts at night, keeps out of campfire glow.
      const cfg = CONFIG.creatures.wolf;
      if (!night && !player.dead) {
        // Dawn breaks the hunt: wolves melt away.
        spawnBurst(particles, c.x, c.y, '#6a5a8a', 10, 90);
        list.splice(i, 1);
        continue;
      }
      const glow = fireLightAt(world, c.x, c.y);
      if (glow > 0) {
        // Circle the fire's edge instead of stepping into the light.
        const fire = nearestFire(world, c.x, c.y);
        const ang = Math.atan2(c.y - fire.y, c.x - fire.x);
        const edgeX = fire.x + Math.cos(ang) * (cfg.fireKeepOut + 20);
        const edgeY = fire.y + Math.sin(ang) * (cfg.fireKeepOut + 20);
        const orbit = ang + Math.PI / 2;
        steer(c, edgeX + Math.cos(orbit) * 60, edgeY + Math.sin(orbit) * 60, cfg.speed * 0.55 * speedMul, dt);
      } else if (!player.dead) {
        steer(c, player.x, player.y, cfg.speed * speedMul, dt);
      }
      if (distP < cfg.attackRange && c.attackTimer <= 0 && !player.dead) {
        c.attackTimer = cfg.attackCooldown;
        events.push({ type: 'attack', creature: c, damage: cfg.damage });
      }
    }

    // Spiked fences bite back.
    for (const f of world.fences) {
      if (f.hp <= 0) continue;
      const d = Math.hypot(c.x - f.x, c.y - f.y);
      if (d < 34) {
        f.hp -= 1;
        c.hp -= CONFIG.crafting.fence.damage;
        c.flash = 0.25;
        const away = Math.atan2(c.y - f.y, c.x - f.x);
        c.vx += Math.cos(away) * 300;
        c.vy += Math.sin(away) * 300;
        spawnBurst(particles, f.x, f.y, '#d8cdb2', 8, 120);
        if (f.hp <= 0) spawnText(particles, f.x, f.y - 20, 'fence broken', '#d8cdb2');
      }
    }

    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.x = Math.max(20, Math.min(CONFIG.world.width - 20, c.x));
    c.y = Math.max(20, Math.min(CONFIG.world.height - 20, c.y));
    if (Math.hypot(c.vx, c.vy) > 20) c.walkPhase += dt * 10;

    if (c.hp <= 0) {
      const color = c.kind === 'wolf' ? '#8a7ab8' : '#b08954';
      spawnBurst(particles, c.x, c.y, color, 18, 160);
      spawnText(particles, c.x, c.y - 24, c.kind === 'wolf' ? 'gloomfang driven off!' : 'boar driven off!', '#ffd27a');
      if (c.kind === 'wolf') sfx.wolfDie(); else sfx.boarDie();
      events.push({ type: 'killed', creature: c });
      list.splice(i, 1);
    }
  }

  // Remove broken fences.
  for (let i = world.fences.length - 1; i >= 0; i--) {
    if (world.fences[i].hp <= 0) world.fences.splice(i, 1);
  }
  return events;
}

function nearestFire(world, x, y) {
  let best = world.fires[0];
  let bestD = Infinity;
  for (const f of world.fires) {
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bestD) { bestD = d; best = f; }
  }
  return best;
}

// Night spawns: more wolves as the nights wear on.
export function nightSpawnCount(cycle) {
  return CONFIG.creatures.wolf.nightSpawn + Math.max(0, cycle.day - 1);
}
