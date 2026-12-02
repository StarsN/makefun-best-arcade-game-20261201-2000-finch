// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the random stream. ?shot=start|play|wave|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, EMBER, FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { achievementById } from './achievements.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';
import { stepStarfield } from './particles.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const input = createInput(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch { /* private mode: the run still counts */ }
}

let screen = SCREEN_TITLE;
let best = readBest();
let over = false;

/** Push an achievement toast onto the screen and play its chime. */
function toastAchievement(id) {
  const a = achievementById(id);
  if (!a) return;
  world.state.toasts.push({ text: `${a.name} — ${a.desc}`, t: 0 });
  sfx.achievement();
}

/** Drain the step's events into sound and toasts; true when the run just ended. */
function handleEvents(events) {
  let ended = false;
  for (const ev of events) {
    if (ev.type === 'shoot') sfx.shoot();
    else if (ev.type === 'explosion') sfx.explode(ev.big);
    else if (ev.type === 'ember') sfx.ember();
    else if (ev.type === 'pickup') sfx.pickup();
    else if (ev.type === 'hurt') sfx.hurt();
    else if (ev.type === 'waveStart') sfx.wave();
    else if (ev.type === 'waveClear') sfx.wave();
    else if (ev.type === 'shieldBlock') sfx.pickup();
    else if (ev.type === 'achievement') toastAchievement(ev.id);
    else if (ev.type === 'gameover') ended = true;
  }
  return ended;
}

function startRun() {
  world.reset();
  screen = SCREEN_PLAY;
  over = false;
  sfx.unlock();
  sfx.startMusic();
  setStatus('Run started. Harvest embers, break shards, survive the waves.');
}

function endRun() {
  screen = SCREEN_OVER;
  over = true;
  sfx.stopMusic();
  sfx.gameOver();
  if (world.state.score > best) {
    best = world.state.score;
    saveBest(best);
  }
  setStatus(`Game over. Final score ${world.state.score}. Best ${best}.`);
}

function setStatus(text) {
  status.textContent = text;
}

if (shot) {
  // Screenshot staging: paint the staged scene twice, then signal readiness.
  const staged = stageShot(shot, world);
  screen = staged.screen;
  best = staged.best;
  if (screen === SCREEN_OVER && world.state.score > best) best = world.state.score;
  renderer.draw(world.state, screen, best);
  renderer.draw(world.state, screen, best);
  window.__shotReady = true;
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    input.tick(dt);

    if (input.consume(ACTION_MUTE)) {
      const muted = sfx.toggleMute();
      setStatus(muted ? 'Sound muted.' : 'Sound on.');
    }

    if (screen === SCREEN_TITLE) {
      // Ambient title: drift the starfield and rain embers without starting waves.
      const state = world.state;
      state.time += dt;
      stepStarfield(state.starfield, dt);
      state.emberTimer -= dt;
      if (state.emberTimer <= 0) {
        state.emberTimer = 1.4;
        state.embers.push({
          x: Math.random() * FIELD.width, y: -16, vy: EMBER.fallSpeed,
          radius: EMBER.radius, t: 0, phase: Math.random() * 6.28,
        });
      }
      for (const m of state.embers) { m.t += dt; m.y += m.vy * dt; }
      state.embers = state.embers.filter((m) => m.y < FIELD.height + 30);
      if (input.consume(ACTION_CONFIRM)) startRun();
    } else if (screen === SCREEN_PLAY) {
      if (input.consume(ACTION_PAUSE)) {
        screen = SCREEN_PAUSED;
        setStatus('Paused.');
      } else if (input.consume(ACTION_RESTART)) {
        startRun();
      } else {
        const steer = input.steer();
        const mouseFresh = input.now() - input.mouse.movedAt < 0.6;
        acc += dt;
        while (acc >= STEP) {
          acc -= STEP;
          const ctl = {
            steerX: steer.x, steerY: steer.y,
            firing: input.firing(),
            mouseX: input.mouse.x, mouseY: input.mouse.y, mouseFresh,
          };
          world.step(STEP, ctl);
          if (handleEvents(world.state.events)) endRun();
          if (screen !== SCREEN_PLAY) break;
        }
      }
    } else if (screen === SCREEN_PAUSED) {
      if (input.consume(ACTION_PAUSE)) {
        screen = SCREEN_PLAY;
        setStatus('Resumed.');
      } else if (input.consume(ACTION_RESTART)) startRun();
    } else if (screen === SCREEN_OVER) {
      if (input.consume(ACTION_RESTART) || input.consume(ACTION_CONFIRM)) startRun();
    }

    renderer.draw(world.state, screen, best);
  }
  requestAnimationFrame(frame);
  setStatus('Ember Harvest loaded. Press Enter or click to launch.');
}
