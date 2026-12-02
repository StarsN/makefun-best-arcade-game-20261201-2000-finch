// Every tuning number for Ember Harvest, in one place. The game runs on a fixed
// 1280 by 720 field; the renderer scales it to the window.
export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const BEST_KEY = 'ember-harvest-best-v1';
export const START_LIVES = 3;
export const MAX_LIVES = 5;

/** Player ship: speed, fire rate, bullet and hit sizes. */
export const PLAYER = {
  radius: 16,
  speed: 430,
  fireInterval: 0.16,
  rapidInterval: 0.085,
  bulletSpeed: 760,
  bulletRadius: 5,
  invulnSeconds: 2.0,
  magnetSeconds: 8,
  shieldSeconds: 0,
};

/** Enemy kinds: score, hit points, speed, size and what they drop. */
export const ENEMY = {
  mote: { score: 50, hp: 1, speed: 85, radius: 15, emberDrop: 1 },
  shard: { score: 80, hp: 1, speed: 170, radius: 13, emberDrop: 1 },
  weaver: { score: 120, hp: 2, speed: 80, radius: 17, emberDrop: 2 },
  bulwark: { score: 200, hp: 4, speed: 55, radius: 26, emberDrop: 3 },
  elite: { score: 1000, hp: 14, speed: 45, radius: 38, emberDrop: 6 },
};

/** Falling embers the ship harvests: score each, and how long they live. */
export const EMBER = { score: 25, radius: 9, fallSpeed: 110, lifeSeconds: 9 };

/** Combo: hits chained inside this window raise the multiplier, one step per 8 hits. */
export const COMBO = { windowSeconds: 2.5, hitsPerStep: 8, maxMultiplier: 8 };

/** Pickups: how long their effect lasts, and how often enemies drop one. */
export const PICKUP = {
  dropChance: 0.09,
  radius: 13,
  fallSpeed: 90,
  rapidSeconds: 10,
  twinSeconds: 12,
};

/** Wave director: squad size grows with the wave, elites arrive every 5th wave. */
export const WAVE = {
  baseCount: 6,
  perWave: 3,
  spawnInterval: 0.7,
  clearBonusPerWave: 100,
  intermissionSeconds: 3,
  eliteEvery: 5,
};
