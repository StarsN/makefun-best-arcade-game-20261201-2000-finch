// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (chase the nearest ember, dodge the nearest threat, always firing), so
// the frame is what a short game really looks like and the same seed always gives
// the same frame. The end scene's pilot never moves, so the shards catch it.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const WAVE_SECONDS = 45;
const END_LIMIT_SECONDS = 600;

/** Steer toward the nearest ember, or away from the nearest threat overhead. */
function autopilot(state, passive) {
  if (passive) return { steerX: 0, steerY: 0, firing: false, mouseFresh: false };
  const p = state.player;
  let steerX = 0;
  let steerY = 0;
  // Dodge: the nearest enemy or bullet almost on top of the ship wins.
  let threat = null;
  let threatD = 1e9;
  for (const e of state.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (e.y < p.y + 40 && d < threatD) { threatD = d; threat = e; }
  }
  for (const b of state.enemyBullets) {
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    if (d < threatD) { threatD = d; threat = b; }
  }
  if (threat && threatD < 170) {
    steerX = p.x < threat.x ? -1 : 1;
    if (threat.y > p.y - 200) steerY = -1;
  } else {
    // Chase the lowest ember, else drift back to the centre low.
    let ember = null;
    for (const m of state.embers) if (!ember || m.y > ember.y) ember = m;
    const targetX = ember ? ember.x : FIELD.width / 2;
    const targetY = ember ? ember.y : FIELD.height - 110;
    steerX = targetX > p.x + 10 ? 1 : targetX < p.x - 10 ? -1 : 0;
    steerY = targetY > p.y + 10 ? 1 : targetY < p.y - 10 ? -1 : 0;
  }
  return { steerX, steerY, firing: true, mouseFresh: false };
}

/**
 * Set `world` to the named scene (start, play, wave or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, autopilot(world.state, true));
    return { screen: SCREEN_TITLE, best: 12450 };
  }
  const passive = name === 'end';
  const seconds = name === 'wave' ? WAVE_SECONDS : name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  let over = false;
  for (let i = 0; i < seconds / STEP; i += 1) {
    if (world.step(STEP, autopilot(world.state, passive)) & EVENT_OVER) { over = true; break; }
  }
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: Math.max(12450, world.state.score) };
}
