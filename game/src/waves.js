// The wave director: builds each wave's spawn queue, feeds enemies in over time,
// and calls the wave clear when the queue is empty and the field is empty.
import { FIELD, WAVE } from './config.js';
import { pickKind, spawnEnemy } from './enemies.js';

/** A wave's queue: a list of { kind, delay } spawn slots, plus an elite on wave 5, 10, ... */
export function buildWaveQueue(wave, random) {
  const queue = [];
  const count = WAVE.baseCount + WAVE.perWave * wave;
  for (let i = 0; i < count; i += 1) {
    queue.push({ kind: pickKind(wave, random), delay: 0.4 + i * WAVE.spawnInterval * random.range(0.7, 1.3) });
  }
  if (wave % WAVE.eliteEvery === 0) {
    queue.push({ kind: 'elite', delay: 1.5 + count * WAVE.spawnInterval * 0.6 });
  }
  return queue;
}

/** Feed the queue: spawn anything whose delay has passed. */
export function stepWaveDirector(state, dt) {
  if (state.wavePhase !== 'active') return;
  state.spawnTimer -= dt;
  while (state.spawnQueue.length > 0 && state.spawnQueue[0].delay <= state.spawnElapsed) {
    const slot = state.spawnQueue.shift();
    const x = state.random.range(50, FIELD.width - 50);
    state.enemies.push(spawnEnemy(slot.kind, x, -40, state.random));
  }
  state.spawnElapsed += dt;
  // Wave clear: nothing left to spawn, nothing left alive.
  if (state.spawnQueue.length === 0 && state.enemies.length === 0) {
    state.wavePhase = 'clear';
    state.waveTimer = WAVE.intermissionSeconds;
    state.waveCleared = state.wave;
    state.score += WAVE.clearBonusPerWave * state.wave;
    state.events.push({ type: 'waveClear', wave: state.wave, bonus: WAVE.clearBonusPerWave * state.wave });
  }
}

/** Start the next wave: new queue, fresh hit flag, banner timer. */
export function startWave(state) {
  state.wave += 1;
  state.wavePhase = 'active';
  state.spawnQueue = buildWaveQueue(state.wave, state.random);
  state.spawnElapsed = 0;
  state.spawnTimer = 0;
  state.waveClean = true;
  state.banner = { text: `WAVE ${state.wave}`, sub: waveSubtitle(state.wave), t: 0, life: 2.2 };
  state.events.push({ type: 'waveStart', wave: state.wave });
}

function waveSubtitle(wave) {
  if (wave % WAVE.eliteEvery === 0) return 'ELITE ON THE FIELD — WATCH THE SKY';
  if (wave === 2) return 'NEW HOSTILE: SHARDS — FAST AND ERRATIC';
  if (wave === 3) return 'NEW HOSTILE: WEAVERS — THEY SHOOT BACK';
  if (wave === 4) return 'NEW HOSTILE: BULWARKS — TOUGH, THEY SPLIT';
  return 'THE HARVEST DEEPENS';
}
