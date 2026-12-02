// Achievements: eight career marks, each with a toast when it unlocks. Checks run
// after every world step, against the run's stats, so nothing is missed.
export const ACHIEVEMENTS = [
  { id: 'first-blood', name: 'First Blood', desc: 'Destroy your first shard' },
  { id: 'ember-hoarder', name: 'Ember Hoarder', desc: 'Harvest 25 embers in one run' },
  { id: 'combo-8', name: 'Overdrive', desc: 'Reach the x8 multiplier' },
  { id: 'flawless-wave', name: 'Flawless Wave', desc: 'Clear a wave without taking a hit' },
  { id: 'wave-5', name: 'Wave Five', desc: 'Clear wave 5' },
  { id: 'wave-10', name: 'Wave Ten', desc: 'Clear wave 10' },
  { id: 'elite-slayer', name: 'Elite Slayer', desc: 'Destroy an elite' },
  { id: 'ten-k', name: 'Ten Thousand', desc: 'Score 10,000 in one run' },
];

/** Unlock every achievement whose condition holds; returns the newly unlocked ones. */
export function checkAchievements(state) {
  const unlocked = [];
  const has = (id) => state.achievements.includes(id);
  const grant = (id) => { if (!has(id)) { state.achievements.push(id); unlocked.push(id); } };
  if (state.stats.kills >= 1) grant('first-blood');
  if (state.stats.embers >= 25) grant('ember-hoarder');
  if (state.multiplier >= 8) grant('combo-8');
  if (state.waveCleared >= 5) grant('wave-5');
  if (state.waveCleared >= 10) grant('wave-10');
  if (state.stats.elitesDown >= 1) grant('elite-slayer');
  if (state.score >= 10000) grant('ten-k');
  return unlocked;
}

/** A wave cleared with no hit taken earns its own mark. */
export function checkFlawless(state) {
  if (state.waveClean && !state.achievements.includes('flawless-wave')) {
    state.achievements.push('flawless-wave');
    return ['flawless-wave'];
  }
  return [];
}

export function achievementById(id) {
  return ACHIEVEMENTS.find((a) => a.id === id);
}
