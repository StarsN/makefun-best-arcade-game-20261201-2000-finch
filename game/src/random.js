// A small seeded random source, so a screenshot seed always stages the same frame.
export function createRandom(seed) {
  let state = seed >>> 0 || 1;
  const next = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  return {
    next,
    /** Integer in [min, max]. */
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    /** Float in [min, max). */
    range: (min, max) => min + next() * (max - min),
    /** Pick one entry of an array. */
    pick: (items) => items[Math.floor(next() * items.length)],
    /** True with the given probability. */
    chance: (p) => next() < p,
  };
}
