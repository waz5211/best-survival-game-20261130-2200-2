// config.js — every tuning number for Emberwild lives here, so balance
// changes touch one file and one file only.

export const CONFIG = {
  title: 'Emberwild',
  subtitle: 'Survive the Hollow Wood',
  goalDays: 5, // survive this many nights to win

  canvas: { width: 1280, height: 720 },
  world: { width: 2600, height: 1800 },

  // A full day is 75 s of light and 45 s of dark.
  cycle: { daySeconds: 75, nightSeconds: 45 },

  player: {
    radius: 16,
    speed: 235,
    maxHealth: 100,
    maxHunger: 100,
    hungerPerSecond: 0.62,
    starveDamagePerSecond: 2,
    swingRange: 78,
    swingArc: 1.9, // radians of the axe arc
    swingSeconds: 0.28,
    swingCooldown: 0.34,
    axeDamage: 25,
    healNearFirePerSecond: 1.6,
    fireHealRadius: 210,
  },

  // Gathering: hits to fell, yield per node.
  gather: {
    treeHits: 3,
    treeYieldWood: 3,
    rockHits: 3,
    rockYieldStone: 3,
    bushYieldBerries: 3,
    bushRegrowSeconds: 30,
    berryHunger: 30,
    berryHeal: 6,
  },

  crafting: {
    campfire: { wood: 5, stone: 3, lightRadius: 230, key: '1' },
    torch: { wood: 2, lightRadius: 130, key: '2' },
    fence: { wood: 4, damage: 12, key: '3' },
  },

  creatures: {
    boar: {
      hp: 40, speed: 95, chargeSpeed: 210, damage: 6,
      aggroRadius: 170, attackRange: 34, attackCooldown: 1.1,
    },
    wolf: {
      hp: 50, speed: 165, damage: 9,
      aggroRadius: 520, attackRange: 34, attackCooldown: 0.9,
      fireKeepOut: 235, // wolves will not step inside a lit campfire's glow
      nightSpawn: 2, // wolves per night, +1 each later night
    },
  },

  weather: {
    rainChancePerSecond: 0.004,
    rainMinSeconds: 12,
    rainMaxSeconds: 26,
  },

  colors: {
    grassDay: '#5d8a4a',
    grassNight: '#1d2f22',
    dirt: '#8a6b46',
    water: '#3f6d8e',
    uiPanel: 'rgba(20, 26, 18, 0.72)',
    uiAccent: '#ffcf5c',
  },
};

// World dressing counts, chosen so the map feels full without crowding.
export const WORLD_COUNTS = {
  trees: 64,
  rocks: 30,
  bushes: 26,
  flowers: 90,
  grassTufts: 220,
  ponds: 3,
};
