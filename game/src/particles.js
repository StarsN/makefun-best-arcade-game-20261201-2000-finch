// Particles, floating texts and the parallax starfield: pure decoration, driven by
// the events the world emits (explosions, harvests, hits, wave banners).
import { FIELD } from './config.js';

/** A fresh starfield: three layers of stars drifting down at different speeds. */
export function createStarfield(random, count = 110) {
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    stars.push({
      x: random.range(0, FIELD.width), y: random.range(0, FIELD.height),
      layer: random.int(1, 3), size: random.range(1, 2.4), twinkle: random.range(0, 6.28),
    });
  }
  return stars;
}

export function stepStarfield(stars, dt) {
  for (const s of stars) {
    s.y += s.layer * 14 * dt;
    s.twinkle += dt;
    if (s.y > FIELD.height) { s.y = -2; s.x = Math.random() * FIELD.width; }
  }
}

/** Burst of sparks at (x, y); big bursts for elites and bulwarks. */
export function burst(state, x, y, big) {
  const n = big ? 26 : 12;
  for (let i = 0; i < n; i += 1) {
    const a = state.random.range(0, Math.PI * 2);
    const speed = state.random.range(60, big ? 320 : 220);
    state.particles.push({
      x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      t: 0, life: state.random.range(0.35, 0.8), size: state.random.range(2, 5),
      color: state.random.pick(['#ffd75e', '#ff9a3d', '#ff6b81', '#fff3c4']),
    });
  }
}

export function stepParticles(state, dt) {
  for (const pt of state.particles) {
    pt.t += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.96;
    pt.vy *= 0.96;
  }
  state.particles = state.particles.filter((pt) => pt.t < pt.life);
  for (const t of state.texts) t.t += dt;
  state.texts = state.texts.filter((t) => t.t < t.life);
}
