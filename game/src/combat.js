// Bullets and collisions: player fire, enemy fire, harvesting embers, and the
// player touching an enemy. All distances are circle tests against radii.
import { COMBO, EMBER, ENEMY, FIELD, PLAYER } from './config.js';
import { spawnEnemy, splitOnDeath } from './enemies.js';

/** Fire the ship's guns: one straight bolt, or a twin spread while twin is up. */
export function fireGuns(state) {
  const p = state.player;
  const interval = state.player.rapidTimer > 0 ? PLAYER.rapidInterval : PLAYER.fireInterval;
  if (p.fireCooldown > 0) return;
  p.fireCooldown = interval;
  state.stats.shotsFired += 1;
  state.events.push({ type: 'shoot' });
  const speed = PLAYER.bulletSpeed;
  if (state.player.twinTimer > 0) {
    state.bullets.push({ x: p.x - 10, y: p.y - 14, vx: -70, vy: -speed, radius: PLAYER.bulletRadius });
    state.bullets.push({ x: p.x + 10, y: p.y - 14, vx: 70, vy: -speed, radius: PLAYER.bulletRadius });
  } else {
    state.bullets.push({ x: p.x, y: p.y - 18, vx: 0, vy: -speed, radius: PLAYER.bulletRadius });
  }
}

function dist2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

/** Move bullets, resolve hits, harvest embers and apply player damage. */
export function stepCombat(state, dt, events) {
  const p = state.player;
  // Player bullets fly up and die off the top.
  for (const b of state.bullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
  state.bullets = state.bullets.filter((b) => b.y > -20 && b.x > -20 && b.x < FIELD.width + 20);
  // Enemy bullets fly on and die off the field.
  for (const b of state.enemyBullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
  state.enemyBullets = state.enemyBullets.filter((b) => b.y < FIELD.height + 20 && b.x > -20 && b.x < FIELD.width + 20);

  // Player bullets against enemies.
  for (const b of state.bullets) {
    if (b.dead) continue;
    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      const r = b.radius + e.radius;
      if (dist2(b, e) < r * r) {
        b.dead = true;
        e.hp -= 1;
        state.stats.shotsHit += 1;
        addCombo(state);
        if (e.hp <= 0) killEnemy(state, e, events);
        break;
      }
    }
  }
  state.bullets = state.bullets.filter((b) => !b.dead);

  // Enemy bullets against the player (shield absorbs one, invulnerability blocks).
  if (p.invuln <= 0) {
    for (const b of state.enemyBullets) {
      const r = b.radius + p.radius - 4;
      if (dist2(b, p) < r * r) {
        b.dead = true;
        hurtPlayer(state, events, 'shot');
      }
    }
    state.enemyBullets = state.enemyBullets.filter((b) => !b.dead);
    // The player touching an enemy hurts too, and destroys that enemy.
    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      const r = e.radius + p.radius - 4;
      if (dist2(e, p) < r * r) {
        e.hp = 0;
        killEnemy(state, e, events);
        hurtPlayer(state, events, 'rammed');
        break;
      }
    }
  }

  // Embers drift down; touching one harvests it for score times the multiplier.
  for (const m of state.embers) {
    m.t += dt;
    m.y += m.vy * dt;
    m.x += Math.sin(m.t * 2 + m.phase) * 18 * dt;
    if (state.player.magnetTimer > 0) {
      const dx = p.x - m.x;
      const dy = p.y - m.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 260) { m.x += (dx / d) * 320 * dt; m.y += (dy / d) * 320 * dt; }
    }
    const r = m.radius + p.radius;
    if (dist2(m, p) < r * r) {
      m.dead = true;
      state.stats.embers += 1;
      addScore(state, EMBER.score, m.x, m.y);
      events.push({ type: 'ember', x: m.x, y: m.y });
    }
  }
  state.embers = state.embers.filter((m) => !m.dead && m.y < FIELD.height + 30 && m.t < EMBER.lifeSeconds);
}

/** One chained hit: refresh the window and step the multiplier up every 8 hits. */
export function addCombo(state) {
  state.combo += 1;
  state.comboTimer = COMBO.windowSeconds;
  const step = Math.floor(state.combo / COMBO.hitsPerStep) + 1;
  state.multiplier = Math.min(COMBO.maxMultiplier, step);
  if (state.combo > state.stats.maxCombo) state.stats.maxCombo = state.combo;
}

/** Score a kill: points times the multiplier, an explosion, drops, and splits. */
export function killEnemy(state, enemy, events) {
  state.stats.kills += 1;
  addScore(state, enemy.score, enemy.x, enemy.y);
  events.push({ type: 'explosion', x: enemy.x, y: enemy.y, big: enemy.elite || enemy.kind === 'bulwark' });
  const drops = ENEMY[enemy.kind].emberDrop;
  for (let i = 0; i < drops; i += 1) {
    state.embers.push({
      x: enemy.x + state.random.range(-14, 14), y: enemy.y, vy: EMBER.fallSpeed * state.random.range(0.8, 1.2),
      radius: EMBER.radius, t: 0, phase: state.random.range(0, 6.28),
    });
  }
  if (state.random.chance(0.09)) {
    const kinds = ['rapid', 'twin', 'shield', 'heart', 'magnet'];
    state.pickups.push({
      kind: state.random.pick(kinds), x: enemy.x, y: enemy.y, vy: 90, radius: 13, t: 0,
    });
  }
  if (enemy.kind === 'elite') events.push({ type: 'eliteDown' });
  for (const child of splitOnDeath(enemy, state.random)) state.enemies.push(child);
}

/** Add points, already multiplied, with a floating score text at the spot. */
export function addScore(state, base, x, y) {
  const gained = base * state.multiplier;
  state.score += gained;
  state.texts.push({ x, y, text: `+${gained}`, t: 0, life: 0.9, color: '#ffd75e' });
}

/** The player is hit: shield absorbs one, otherwise a life, combo reset, brief mercy. */
export function hurtPlayer(state, events, cause) {
  const p = state.player;
  if (p.shield) {
    p.shield = false;
    p.invuln = 1.2;
    events.push({ type: 'shieldBlock', x: p.x, y: p.y });
    return;
  }
  state.lives -= 1;
  state.combo = 0;
  state.multiplier = 1;
  state.comboTimer = 0;
  p.invuln = 2.0;
  state.stats.hitsTaken += 1;
  state.waveClean = false;
  events.push({ type: 'hurt', x: p.x, y: p.y, cause });
  if (state.lives <= 0) events.push({ type: 'gameover' });
}
