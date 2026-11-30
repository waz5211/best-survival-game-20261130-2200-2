// world.js — the Hollow Wood itself: terrain, gatherable nodes, ponds,
// campfires and fences the player builds. Pure data + placement rules;
// drawing lives in render.js.

import { CONFIG, WORLD_COUNTS } from './config.js';

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function farFromCenter(x, y, min) {
  const cx = CONFIG.world.width / 2;
  const cy = CONFIG.world.height / 2;
  return Math.hypot(x - cx, y - cy) > min;
}

export function createWorld() {
  const W = CONFIG.world.width;
  const H = CONFIG.world.height;
  const world = {
    trees: [],
    rocks: [],
    bushes: [],
    flowers: [],
    grass: [],
    ponds: [],
    fires: [], // campfires the player builds
    fences: [], // spiked fences the player builds
    stumps: [],
  };

  for (let i = 0; i < WORLD_COUNTS.trees; i++) {
    const x = rand(70, W - 70);
    const y = rand(70, H - 70);
    if (!farFromCenter(x, y, 130)) continue;
    world.trees.push({
      id: i, x, y, hits: 0, alive: true,
      kind: Math.random() < 0.7 ? 'pine' : 'oak',
      sway: rand(0, Math.PI * 2),
      scale: rand(0.85, 1.3),
    });
  }
  for (let i = 0; i < WORLD_COUNTS.rocks; i++) {
    const x = rand(60, W - 60);
    const y = rand(60, H - 60);
    if (!farFromCenter(x, y, 110)) continue;
    world.rocks.push({
      id: i, x, y, hits: 0, alive: true,
      scale: rand(0.8, 1.4), shade: rand(0, 1),
    });
  }
  for (let i = 0; i < WORLD_COUNTS.bushes; i++) {
    const x = rand(60, W - 60);
    const y = rand(60, H - 60);
    if (!farFromCenter(x, y, 100)) continue;
    world.bushes.push({
      id: i, x, y, berries: CONFIG.gather.bushYieldBerries,
      regrowAt: 0, scale: rand(0.9, 1.25),
    });
  }
  for (let i = 0; i < WORLD_COUNTS.flowers; i++) {
    world.flowers.push({
      x: rand(30, W - 30), y: rand(30, H - 30),
      hue: ['#e8a2c0', '#f2d06b', '#c9a2e8', '#f2f2f2'][i % 4],
      phase: rand(0, Math.PI * 2),
    });
  }
  for (let i = 0; i < WORLD_COUNTS.grassTufts; i++) {
    world.grass.push({ x: rand(20, W - 20), y: rand(20, H - 20), phase: rand(0, Math.PI * 2) });
  }
  for (let i = 0; i < WORLD_COUNTS.ponds; i++) {
    world.ponds.push({
      x: rand(400, W - 400), y: rand(350, H - 350),
      rx: rand(120, 190), ry: rand(70, 110),
    });
  }
  return world;
}

// The nearest gatherable node within reach of a point, or null.
export function nodeNear(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const t of world.trees) {
    if (!t.alive) continue;
    const d = Math.hypot(t.x - x, t.y - y);
    if (d < bestD) { bestD = d; best = { kind: 'tree', node: t }; }
  }
  for (const r of world.rocks) {
    if (!r.alive) continue;
    const d = Math.hypot(r.x - x, r.y - y);
    if (d < bestD) { bestD = d; best = { kind: 'rock', node: r }; }
  }
  for (const b of world.bushes) {
    if (b.berries <= 0) continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < bestD) { bestD = d; best = { kind: 'bush', node: b }; }
  }
  return best;
}

// Is a point inside water? Creatures and the player wade slowly there.
export function inPond(world, x, y) {
  for (const p of world.ponds) {
    const dx = (x - p.x) / p.rx;
    const dy = (y - p.y) / p.ry;
    if (dx * dx + dy * dy < 1) return true;
  }
  return false;
}

// Campfire glow at a point: the strongest light radius covering it.
export function fireLightAt(world, x, y) {
  let best = 0;
  for (const f of world.fires) {
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < f.lightRadius) best = Math.max(best, f.lightRadius - d);
  }
  return best;
}

export function addCampfire(world, x, y) {
  const fire = {
    x, y,
    lightRadius: CONFIG.crafting.campfire.lightRadius,
    flicker: Math.random() * Math.PI * 2,
  };
  world.fires.push(fire);
  return fire;
}

export function addFence(world, x, y, angle) {
  const fence = { x, y, angle, hp: 3 };
  world.fences.push(fence);
  return fence;
}

// Bushes regrow their berries over time.
export function updateWorld(world, dt, now) {
  for (const b of world.bushes) {
    if (b.berries <= 0 && now >= b.regrowAt) {
      b.berries = CONFIG.gather.bushYieldBerries;
    }
  }
}
