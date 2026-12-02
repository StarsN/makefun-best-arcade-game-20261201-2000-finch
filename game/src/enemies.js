// Enemy kinds, their spawn patterns and their steering. An enemy is a plain object:
// { kind, x, y, vx, vy, hp, maxHp, radius, score, t, phase, fireTimer, elite }.
import { ENEMY, FIELD } from './config.js';

/** Build one enemy of `kind` at (x, y); y above the field for a fresh entrance. */
export function spawnEnemy(kind, x, y, random) {
  const spec = ENEMY[kind];
  return {
    kind,
    x,
    y,
    vx: 0,
    vy: spec.speed,
    hp: spec.hp,
    maxHp: spec.hp,
    radius: spec.radius,
    score: spec.score,
    t: 0,
    phase: random.range(0, Math.PI * 2),
    fireTimer: random.range(1.2, 2.4),
    elite: kind === 'elite',
  };
}

/** Which kinds a wave may use: new kinds join as the waves climb. */
export function kindsForWave(wave) {
  const kinds = ['mote'];
  if (wave >= 2) kinds.push('shard');
  if (wave >= 3) kinds.push('weaver');
  if (wave >= 4) kinds.push('bulwark');
  return kinds;
}

/** Pick a kind for one spawn slot, weighted toward the easy kinds early on. */
export function pickKind(wave, random) {
  const kinds = kindsForWave(wave);
  const roll = random.next();
  if (wave >= 4 && roll < 0.16) return 'bulwark';
  if (wave >= 3 && roll < 0.42) return 'weaver';
  if (wave >= 2 && roll < 0.66) return 'shard';
  return kinds[0];
}

/** Steer one enemy for a step; returns enemy bullets it fires this step. */
export function updateEnemy(enemy, dt, player, random) {
  enemy.t += dt;
  const spec = ENEMY[enemy.kind];
  const shots = [];
  if (enemy.kind === 'mote') {
    enemy.x += Math.sin(enemy.t * 1.6 + enemy.phase) * 42 * dt;
    enemy.y += spec.speed * dt;
  } else if (enemy.kind === 'shard') {
    enemy.x += Math.sin(enemy.t * 5 + enemy.phase) * 190 * dt;
    enemy.y += spec.speed * dt;
  } else if (enemy.kind === 'weaver') {
    enemy.y += spec.speed * dt * 0.7;
    if (enemy.y > 120 && enemy.y < 320) {
      enemy.x += Math.sin(enemy.t * 2.2 + enemy.phase) * 120 * dt;
      enemy.fireTimer -= dt;
      if (enemy.fireTimer <= 0) {
        enemy.fireTimer = random.range(1.6, 2.6);
        const dx = player.x - enemy.x;
        const dy = player.y - enemy.y;
        const len = Math.hypot(dx, dy) || 1;
        shots.push({ x: enemy.x, y: enemy.y + enemy.radius, vx: (dx / len) * 260, vy: (dy / len) * 260, radius: 6 });
      }
    }
  } else if (enemy.kind === 'bulwark') {
    enemy.y += spec.speed * dt;
    enemy.x += Math.sin(enemy.t * 0.9 + enemy.phase) * 24 * dt;
  } else if (enemy.kind === 'elite') {
    // Elites sink to a holding height, strafe, and fire radial bursts.
    if (enemy.y < 130) enemy.y += spec.speed * dt;
    else {
      enemy.x += Math.sin(enemy.t * 1.1 + enemy.phase) * 150 * dt;
      enemy.fireTimer -= dt;
      if (enemy.fireTimer <= 0) {
        enemy.fireTimer = 2.4;
        for (let i = 0; i < 8; i += 1) {
          const a = (i / 8) * Math.PI * 2 + enemy.phase;
          shots.push({ x: enemy.x, y: enemy.y, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200 + 60, radius: 6 });
        }
      }
    }
  }
  enemy.x = Math.max(enemy.radius, Math.min(FIELD.width - enemy.radius, enemy.x));
  return shots;
}

/** A bulwark breaks into two motes when it dies. */
export function splitOnDeath(enemy, random) {
  if (enemy.kind !== 'bulwark') return [];
  return [
    spawnEnemy('mote', enemy.x - 22, enemy.y, random),
    spawnEnemy('mote', enemy.x + 22, enemy.y, random),
  ];
}
