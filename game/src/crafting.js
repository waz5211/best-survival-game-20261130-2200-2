// crafting.js — the inventory and the three things it can become.
// Gathering leads to crafting, and crafting answers the night.

import { CONFIG } from './config.js';

export function createInventory() {
  return {
    wood: 0,
    stone: 0,
    berries: 0,
    torch: false, // a lit torch in hand: portable light
    torches: 0, // spare torches carried
    firesBuilt: 0,
    fencesBuilt: 0,
    gathered: 0,
    crafted: 0,
  };
}

export const RECIPES = [
  {
    id: 'campfire', key: '1', name: 'Campfire',
    desc: 'Warm light. Wolves keep their distance, wounds mend nearby.',
    cost: { wood: CONFIG.crafting.campfire.wood, stone: CONFIG.crafting.campfire.stone },
  },
  {
    id: 'torch', key: '2', name: 'Torch',
    desc: 'A small carried flame. Pushes the dark back a little.',
    cost: { wood: CONFIG.crafting.torch.wood },
  },
  {
    id: 'fence', key: '3', name: 'Spike fence',
    desc: 'Sharp stakes. Anything that charges into it gets hurt.',
    cost: { wood: CONFIG.crafting.fence.wood },
  },
];

export function canAfford(inv, recipe) {
  return Object.entries(recipe.cost).every(([k, v]) => (inv[k] || 0) >= v);
}

export function payCost(inv, recipe) {
  for (const [k, v] of Object.entries(recipe.cost)) inv[k] -= v;
}

export function recipeByKey(key) {
  return RECIPES.find((r) => r.key === key);
}

// One-line cost text for the HUD, e.g. "5 wood · 3 stone".
export function costText(recipe) {
  return Object.entries(recipe.cost)
    .map(([k, v]) => `${v} ${k}`)
    .join(' · ');
}
