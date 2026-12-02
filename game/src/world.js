// The world: one run's state and its fixed-step advance. Screens (title, play,
// paused, game over) live in main.js; this module only simulates a run in progress.
import { COMBO, EMBER, FIELD, PLAYER, START_LIVES, STEP, WAVE } from './config.js';
import { updateEnemy } from './enemies.js';
import { fireGuns, stepCombat } from './combat.js';
import { stepPickups } from './pickups.js';
import { burst, createStarfield, stepParticles, stepStarfield } from './particles.js';
import { checkAchievements, checkFlawless } from './achievements.js';
import { startWave, stepWaveDirector } from './waves.js';

export const EVENT_OVER = 1;

/** A fresh run: ship centred low, three lives, wave 0 waiting to begin. */
export function createWorld(random) {
  const state = {
    random,
    time: 0,
    score: 0,
    lives: START_LIVES,
    wave: 0,
    waveCleared: 0,
    wavePhase: 'intro',
    waveTimer: 1.0,
    waveClean: true,
    spawnQueue: [],
    spawnElapsed: 0,
    spawnTimer: 0,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    banner: null,
    player: freshPlayer(),
    enemies: [],
    bullets: [],
    enemyBullets: [],
    embers: [],
    pickups: [],
    particles: [],
    texts: [],
    toasts: [],
    achievements: [],
    stats: { shotsFired: 0, shotsHit: 0, kills: 0, embers: 0, hitsTaken: 0, maxCombo: 0, elitesDown: 0 },
    starfield: createStarfield(random),
    emberTimer: 1.2,
    events: [],
  };

  function freshPlayer() {
    return {
      x: FIELD.width / 2, y: FIELD.height - 110,
      fireCooldown: 0, invuln: 0, shield: false,
      rapidTimer: 0, twinTimer: 0, magnetTimer: 0,
      radius: PLAYER.radius, tilt: 0,
    };
  }

  function reset() {
    state.time = 0;
    state.score = 0;
    state.lives = START_LIVES;
    state.wave = 0;
    state.waveCleared = 0;
    state.wavePhase = 'intro';
    state.waveTimer = 1.0;
    state.waveClean = true;
    state.spawnQueue = [];
    state.spawnElapsed = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.multiplier = 1;
    state.banner = null;
    state.player = freshPlayer();
    state.enemies = [];
    state.bullets = [];
    state.enemyBullets = [];
    state.embers = [];
    state.pickups = [];
    state.particles = [];
    state.texts = [];
    state.toasts = [];
    state.achievements = [];
    state.stats = { shotsFired: 0, shotsHit: 0, kills: 0, embers: 0, hitsTaken: 0, maxCombo: 0, elitesDown: 0 };
    state.starfield = createStarfield(random);
    state.emberTimer = 1.2;
    state.events = [];
  }

  /**
   * Advance one fixed step. `ctl` is { steerX, steerY, firing, mouseX, mouseY,
   * mouseFresh }: keyboard steering, or the ship easing toward a fresh mouse spot.
   * Returns a bitmask: EVENT_OVER when the run just ended.
   */
  function step(dt, ctl) {
    const events = [];
    state.events = events;
    state.time += dt;
    const p = state.player;

    // Wave flow: intro counts down, clear counts down, then the next wave starts.
    if (state.wavePhase === 'intro' || state.wavePhase === 'clear') {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) {
        if (state.wavePhase === 'clear') {
          for (const id of checkFlawless(state)) events.push({ type: 'achievement', id });
        }
        startWave(state);
      }
    }
    stepWaveDirector(state, dt);

    // Steering: keys win; otherwise ease toward a recently moved mouse.
    let mx = ctl.steerX;
    let my = ctl.steerY;
    if (mx === 0 && my === 0 && ctl.mouseFresh) {
      const dx = ctl.mouseX - p.x;
      const dy = ctl.mouseY - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 6) { mx = dx / d; my = dy / d; }
    }
    const len = Math.hypot(mx, my) || 1;
    if (mx !== 0 || my !== 0) {
      p.x += (mx / len) * PLAYER.speed * dt;
      p.y += (my / len) * PLAYER.speed * dt;
    }
    p.x = Math.max(24, Math.min(FIELD.width - 24, p.x));
    p.y = Math.max(96, Math.min(FIELD.height - 24, p.y));
    p.tilt = Math.max(-0.35, Math.min(0.35, (mx / len) * 0.35));

    // Timers.
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.rapidTimer = Math.max(0, p.rapidTimer - dt);
    p.twinTimer = Math.max(0, p.twinTimer - dt);
    p.magnetTimer = Math.max(0, p.magnetTimer - dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) { state.combo = 0; state.multiplier = 1; }
    }
    if (state.banner) {
      state.banner.t += dt;
      if (state.banner.t > state.banner.life) state.banner = null;
    }
    for (const t of state.toasts) t.t += dt;
    state.toasts = state.toasts.filter((t) => t.t < 3.2);

    // Guns.
    if (ctl.firing) fireGuns(state);

    // Enemies steer and shoot; their bullets join the field.
    for (const e of state.enemies) {
      for (const shot of updateEnemy(e, dt, p, random)) state.enemyBullets.push(shot);
    }
    state.enemies = state.enemies.filter((e) => e.hp > 0 && e.y < FIELD.height + 60);

    // Ambient embers drift in from the top so there is always something to harvest.
    state.emberTimer -= dt;
    if (state.emberTimer <= 0) {
      state.emberTimer = random.range(1.1, 2.0);
      const n = random.chance(0.4) ? 2 : 1;
      for (let i = 0; i < n; i += 1) {
        state.embers.push({
          x: random.range(40, FIELD.width - 40), y: -16, vy: EMBER.fallSpeed * random.range(0.8, 1.2),
          radius: EMBER.radius, t: 0, phase: random.range(0, 6.28),
        });
      }
    }

    stepCombat(state, dt, events);
    stepPickups(state, dt, events);

    // Consume the events: particles, toasts, elite tally, game over.
    for (const ev of events) {
      if (ev.type === 'explosion') burst(state, ev.x, ev.y, ev.big);
      else if (ev.type === 'hurt') burst(state, ev.x, ev.y, false);
      else if (ev.type === 'eliteDown') state.stats.elitesDown += 1;
      else if (ev.type === 'waveClear') {
        state.texts.push({ x: FIELD.width / 2, y: 300, text: `WAVE BONUS +${ev.bonus}`, t: 0, life: 1.6, color: '#ffd75e' });
      }
    }
    for (const id of checkAchievements(state)) events.push({ type: 'achievement', id });
    stepParticles(state, dt);
    stepStarfield(state.starfield, dt);

    if (events.some((ev) => ev.type === 'gameover')) return EVENT_OVER;
    return 0;
  }

  return { state, reset, step };
}
