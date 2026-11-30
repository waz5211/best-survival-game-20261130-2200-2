// main.js — boots Emberwild, runs the frame loop, and owns the game's
// state machine: title → playing → paused → game over / win.

import { CONFIG } from './config.js';
import { bindInput, keys, mouse, keyPressed, moveVector, endFrameInput } from './input.js';
import { initAudio, resumeAudio, toggleMute, sfx, setFireCrackle } from './audio.js';
import { createWorld, addCampfire, addFence, updateWorld, fireLightAt, inPond } from './world.js';
import { createInventory, recipeByKey, canAfford, payCost } from './crafting.js';
import { createCycle, updateCycle, isNight } from './cycle.js';
import { createPlayer, updatePlayer, hurtPlayer, eatBerry, axeHitCreature } from './player.js';
import { createCreatures, updateCreatures, spawnBoar, spawnWolf, nightSpawnCount } from './creatures.js';
import { createParticles, updateParticles, drawParticles, spawnEmber, spawnLeaf, spawnText } from './particles.js';
import { drawWorld, drawCreature, drawPlayer, drawLighting, drawRain, drawFog, drawFireflies, drawThreatArrows } from './render.js';
import { drawHUD, drawTitle, drawPaused, drawGameOver, drawWin } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.canvas.width;
canvas.height = CONFIG.canvas.height;
bindInput(canvas);
initAudio();

const game = {
  state: 'title', // title | playing | paused | over | win
  world: createWorld(),
  player: createPlayer(),
  inv: createInventory(),
  cycle: createCycle(),
  creatures: createCreatures(),
  particles: createParticles(),
  cam: { x: 0, y: 0 },
  drivenOff: 0,
  boarsSpawned: 0,
  nightSpawnedForDay: 0,
  lastTime: 0,
  elapsed: 0,
  leafTimer: 0,
  emberTimer: 0,
  startedAt: 0,
};

function resetGame() {
  game.world = createWorld();
  game.player = createPlayer();
  game.inv = createInventory();
  game.cycle = createCycle();
  game.creatures = createCreatures();
  game.particles = createParticles();
  game.drivenOff = 0;
  game.boarsSpawned = 0;
  game.nightSpawnedForDay = 0;
  game.elapsed = 0;
  game.startedAt = performance.now();
  // A few boars roam the wood from the start.
  for (let i = 0; i < 3; i++) spawnBoar(game.creatures, game.world, game.player);
  game.boarsSpawned = 3;
}

function startGame() {
  resetGame();
  game.state = 'playing';
  resumeAudio();
  sfx.click();
}

function tryCraft(recipeId) {
  const recipe = recipeByKey(recipeId);
  if (!recipe || game.state !== 'playing') return;
  const inv = game.inv;
  if (!canAfford(inv, recipe)) {
    sfx.denied();
    spawnText(game.particles, game.player.x, game.player.y - 40, 'not enough — gather more', '#ff9d8a');
    return;
  }
  payCost(inv, recipe);
  inv.crafted += 1;
  const p = game.player;
  if (recipe.id === 'campfire') {
    const fx = p.x + Math.cos(p.aimAngle) * 44;
    const fy = p.y + Math.sin(p.aimAngle) * 44;
    addCampfire(game.world, fx, fy);
    inv.firesBuilt += 1;
    sfx.build();
    spawnText(game.particles, fx, fy - 30, 'campfire lit', '#ffd27a');
  } else if (recipe.id === 'torch') {
    if (inv.torch) {
      inv.torches += 1;
      spawnText(game.particles, p.x, p.y - 40, 'spare torch stowed', '#ffd27a');
    } else {
      inv.torch = true;
      spawnText(game.particles, p.x, p.y - 40, 'torch lit', '#ffd27a');
    }
    sfx.craft();
  } else if (recipe.id === 'fence') {
    const fx = p.x + Math.cos(p.aimAngle) * 48;
    const fy = p.y + Math.sin(p.aimAngle) * 48;
    addFence(game.world, fx, fy, p.aimAngle + Math.PI / 2);
    inv.fencesBuilt += 1;
    sfx.build();
    spawnText(game.particles, fx, fy - 24, 'spike fence raised', '#ffd27a');
  }
}

function update(dt) {
  const g = game;
  g.elapsed += dt;
  const now = g.elapsed;

  if (g.state !== 'playing') return;

  updateCycle(g.cycle, dt, now);
  updateWorld(g.world, dt, now);

  // Daytime boars drift in to keep the wood lively.
  if (!isNight(g.cycle) && g.creatures.filter((c) => c.kind === 'boar').length < 3 && Math.random() < dt * 0.05) {
    spawnBoar(g.creatures, g.world, g.player);
  }
  // Nightfall brings the gloomfangs.
  if (isNight(g.cycle) && g.nightSpawnedForDay !== g.cycle.day) {
    g.nightSpawnedForDay = g.cycle.day;
    const n = nightSpawnCount(g.cycle);
    for (let i = 0; i < n; i++) spawnWolf(g.creatures, g.world, g.player);
  }

  // Input → player.
  const input = {
    move: moveVector(),
    clicked: mouse.clicked,
    mouseWorldX: mouse.x + g.cam.x,
    mouseWorldY: mouse.y + g.cam.y,
  };
  mouse.worldX = input.mouseWorldX;
  mouse.worldY = input.mouseWorldY;

  const events = updatePlayer(g.player, g.inv, g.world, g.cycle, input, dt, now, g.particles);
  for (const e of events) {
    if (e.type === 'swing') {
      // The axe can also hit creatures.
      for (const c of g.creatures) {
        if (axeHitCreature(g.player, c)) {
          c.flash = 0.25;
          spawnText(g.particles, c.x, c.y - 28, `-${CONFIG.player.axeDamage}`, '#ffffff');
          sfx.chop();
        }
      }
    }
    if (e.type === 'felled' && e.kind === 'tree') {
      g.world.stumps.push({ x: g.player.x + Math.cos(g.player.swingAngle) * 40, y: g.player.y + Math.sin(g.player.swingAngle) * 40 });
    }
  }

  const cEvents = updateCreatures(g.creatures, g.world, g.player, g.cycle, dt, now, g.particles);
  for (const e of cEvents) {
    if (e.type === 'attack') hurtPlayer(g.player, e.damage, e.creature.x, e.creature.y);
    if (e.type === 'killed') g.drivenOff += 1;
  }

  // Crafting keys and eating.
  if (keyPressed('Digit1')) tryCraft('1');
  if (keyPressed('Digit2')) tryCraft('2');
  if (keyPressed('Digit3')) tryCraft('3');
  if (keyPressed('KeyQ')) {
    if (eatBerry(g.player, g.inv)) {
      spawnText(g.particles, g.player.x, g.player.y - 40, '+food', '#ff9db1');
    }
  }
  if (keyPressed('KeyM')) {
    const m = toggleMute();
    spawnText(g.particles, g.player.x, g.player.y - 40, m ? 'muted' : 'sound on', '#f4ead2');
  }
  if (keyPressed('KeyP') || keyPressed('Escape')) {
    g.state = 'paused';
    sfx.click();
  }

  // Ambient particles: embers from fires, leaves in the breeze.
  g.emberTimer -= dt;
  if (g.emberTimer <= 0) {
    g.emberTimer = 0.12;
    for (const f of g.world.fires) spawnEmber(g.particles, f.x, f.y);
  }
  g.leafTimer -= dt;
  if (g.leafTimer <= 0 && !isNight(g.cycle)) {
    g.leafTimer = 0.6;
    spawnLeaf(g.particles, g.cam.x + Math.random() * CONFIG.canvas.width, g.cam.y + Math.random() * 200);
  }

  updateParticles(g.particles, dt);

  // Fire crackle when close to a fire.
  setFireCrackle(fireLightAt(g.world, g.player.x, g.player.y) > 0);

  // Camera follows the player, clamped to the world.
  const tx = Math.max(0, Math.min(CONFIG.world.width - CONFIG.canvas.width, g.player.x - CONFIG.canvas.width / 2));
  const ty = Math.max(0, Math.min(CONFIG.world.height - CONFIG.canvas.height, g.player.y - CONFIG.canvas.height / 2));
  g.cam.x += (tx - g.cam.x) * Math.min(1, 6 * dt);
  g.cam.y += (ty - g.cam.y) * Math.min(1, 6 * dt);

  // Endings.
  if (g.player.dead) {
    g.state = 'over';
    setFireCrackle(false);
    sfx.lose();
  } else if (g.cycle.day > CONFIG.goalDays) {
    g.state = 'win';
    setFireCrackle(false);
    sfx.win();
  }
}

function render() {
  const g = game;
  ctx.clearRect(0, 0, CONFIG.canvas.width, CONFIG.canvas.height);
  if (g.state === 'title') {
    drawTitle(ctx, g);
    return;
  }
  drawWorld(ctx, g.world, g.cycle, g.cam, g.elapsed, g.player);
  // Creatures and player, back to front.
  const actors = [];
  for (const c of g.creatures) actors.push({ y: c.y, draw: () => drawCreature(ctx, c, g.cam, g.cycle) });
  actors.push({ y: g.player.y, draw: () => drawPlayer(ctx, g.player, g.inv, g.cam, g.cycle, g.elapsed) });
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();
  drawParticles(ctx, g.particles, g.cam);
  drawFireflies(ctx, g.cycle, g.cam, g.elapsed);
  drawLighting(ctx, g.world, g.cycle, g.cam, g.player, g.inv);
  drawRain(ctx, g.cycle, g.elapsed);
  drawFog(ctx, g.cycle);
  drawThreatArrows(ctx, g.creatures, g.cam, g.player);
  if (g.state === 'playing' || g.state === 'paused') drawHUD(ctx, g);
  if (g.state === 'paused') drawPaused(ctx);
  if (g.state === 'over') drawGameOver(ctx, g);
  if (g.state === 'win') drawWin(ctx, g);
}

function frame(t) {
  const dt = Math.min(0.05, (t - game.lastTime) / 1000 || 0.016);
  game.lastTime = t;
  if (game.state === 'title') {
    if (mouse.clicked) startGame();
    if (keyPressed('Enter') || keyPressed('Space')) startGame();
  } else if (game.state === 'paused') {
    if (mouse.clicked || keyPressed('KeyP') || keyPressed('Escape')) {
      game.state = 'playing';
      sfx.click();
    }
  } else if (game.state === 'over' || game.state === 'win') {
    if (keyPressed('KeyR') || mouse.clicked) startGame();
  } else {
    update(dt);
  }
  render();
  endFrameInput();
  requestAnimationFrame(frame);
}

// Resize the canvas element to fit its window while keeping 16:9.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / CONFIG.canvas.width, window.innerHeight / CONFIG.canvas.height);
  canvas.style.width = `${Math.floor(CONFIG.canvas.width * scale)}px`;
  canvas.style.height = `${Math.floor(CONFIG.canvas.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();
requestAnimationFrame(frame);

// ---- screenshot staging hook ----
// Used only by the maker's own screenshot script: puts the live game into
// a chosen moment (day gathering, night defence, ...) so the screenshots
// show the real game at its best. It drives the same state the player
// builds by playing; nothing here draws anything the game cannot show.
window.__emberwild = {
  game,
  start: startGame,
  scene(name) {
    startGame();
    const g = game;
    if (name === 'gather') {
      g.inv.wood = 4; g.inv.stone = 2; g.inv.berries = 5;
      g.inv.gathered = 11;
      g.cycle.time = 30;
      // Stand on dry land beside a living tree, ready to chop.
      const tree = g.world.trees.find((t) => t.alive && !inPond(g.world, t.x, t.y));
      if (tree) {
        g.player.x = tree.x - 70;
        g.player.y = tree.y + 20;
      } else {
        g.player.x = CONFIG.world.width / 2 + 120;
        g.player.y = CONFIG.world.height / 2 + 60;
      }
    } else if (name === 'night') {
      g.inv.wood = 12; g.inv.stone = 8; g.inv.berries = 6;
      g.inv.gathered = 26;
      g.inv.crafted = 1;
      g.inv.torch = true;
      addCampfire(g.world, g.player.x + 90, g.player.y - 40);
      g.inv.firesBuilt = 1;
      g.cycle.time = CONFIG.cycle.daySeconds + 12;
      for (let i = 0; i < 3; i++) spawnWolf(g.creatures, g.world, g.player);
      // Two gloomfangs prowl just outside the firelight, in view.
      const fire = g.world.fires[0];
      g.creatures.filter((c) => c.kind === 'wolf').slice(0, 2).forEach((c, i) => {
        c.x = fire.x + (i === 0 ? 300 : -290);
        c.y = fire.y + (i === 0 ? -90 : 130);
      });
    } else if (name === 'build') {
      g.inv.wood = 14; g.inv.stone = 9; g.inv.berries = 4;
      g.inv.gathered = 27;
      g.cycle.time = 55;
      // Build on dry land beside a tree, so the fences stand on grass.
      const tree = g.world.trees.find((t) => t.alive && !inPond(g.world, t.x, t.y));
      if (tree) {
        g.player.x = tree.x - 70;
        g.player.y = tree.y + 20;
      }
      addCampfire(g.world, g.player.x - 60, g.player.y + 30);
      addFence(g.world, g.player.x + 90, g.player.y - 50, 0.4);
      addFence(g.world, g.player.x + 110, g.player.y + 60, -0.3);
      g.inv.firesBuilt = 1;
      g.inv.fencesBuilt = 2;
      g.inv.crafted = 3;
      spawnBoar(g.creatures, g.world, g.player);
      g.creatures[g.creatures.length - 1].x = g.player.x + 240;
      g.creatures[g.creatures.length - 1].y = g.player.y - 90;
    } else if (name === 'dawn') {
      g.inv.wood = 9; g.inv.stone = 6; g.inv.berries = 8;
      g.inv.gathered = 23;
      g.inv.crafted = 1;
      g.cycle.day = 2;
      g.cycle.time = 2;
      g.player.health = 82;
      // Stand on dry land beside a tree; the fire stays out of the pond.
      const tree = g.world.trees.find((t) => t.alive && !inPond(g.world, t.x, t.y));
      if (tree) {
        g.player.x = tree.x - 70;
        g.player.y = tree.y + 20;
      }
      addCampfire(g.world, g.player.x + 70, g.player.y + 50);
      g.inv.firesBuilt = 1;
    }
    // Snap the camera onto the player at once.
    g.cam.x = Math.max(0, Math.min(CONFIG.world.width - CONFIG.canvas.width, g.player.x - CONFIG.canvas.width / 2));
    g.cam.y = Math.max(0, Math.min(CONFIG.world.height - CONFIG.canvas.height, g.player.y - CONFIG.canvas.height / 2));
  },
};
