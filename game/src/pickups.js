// Pickups: five kinds, each with a colour, a glyph and an effect when collected.
// rapid: faster fire. twin: a second angled bolt. shield: absorb one hit.
// heart: +1 life (up to the cap). magnet: embers fly to the ship.
import { MAX_LIVES, PICKUP } from './config.js';

export const PICKUP_KINDS = {
  rapid: { color: '#ffb347', glyph: 'R', label: 'RAPID FIRE' },
  twin: { color: '#7ee7ff', glyph: 'T', label: 'TWIN SHOT' },
  shield: { color: '#8dff9e', glyph: 'S', label: 'SHIELD UP' },
  heart: { color: '#ff6b81', glyph: '+', label: '+1 LIFE' },
  magnet: { color: '#d08dff', glyph: 'M', label: 'EMBER MAGNET' },
};

/** Move pickups down; collect one by touch and apply its effect. */
export function stepPickups(state, dt, events) {
  const p = state.player;
  for (const pk of state.pickups) {
    pk.t += dt;
    pk.y += pk.vy * dt;
    const dx = p.x - pk.x;
    const dy = p.y - pk.y;
    if (dx * dx + dy * dy < (pk.radius + p.radius) * (pk.radius + p.radius)) {
      pk.dead = true;
      applyPickup(state, pk.kind);
      events.push({ type: 'pickup', kind: pk.kind, x: pk.x, y: pk.y });
    }
  }
  state.pickups = state.pickups.filter((pk) => !pk.dead && pk.y < 760);
}

function applyPickup(state, kind) {
  const p = state.player;
  if (kind === 'rapid') p.rapidTimer = PICKUP.rapidSeconds;
  else if (kind === 'twin') p.twinTimer = PICKUP.twinSeconds;
  else if (kind === 'shield') p.shield = true;
  else if (kind === 'heart') state.lives = Math.min(MAX_LIVES, state.lives + 1);
  else if (kind === 'magnet') p.magnetTimer = PICKUP.magnetSeconds;
}
