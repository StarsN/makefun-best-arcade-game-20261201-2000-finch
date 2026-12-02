// Everything the player sees: the field, the ship, the enemies, the HUD and the
// four screens (title, play, paused, game over). All art is drawn, no images.
import { FIELD } from './config.js';
import { PICKUP_KINDS } from './pickups.js';
import { achievementById } from './achievements.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const ENEMY_COLORS = {
  mote: '#ffb347',
  shard: '#ff5a5a',
  weaver: '#c07dff',
  bulwark: '#9fb4c7',
  elite: '#ff4fd8',
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    scale = Math.min(w / FIELD.width, h / FIELD.height) * dpr;
    offsetX = (canvas.width - FIELD.width * scale) / 2;
    offsetY = (canvas.height - FIELD.height * scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  function draw(state, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05060f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    drawBackground(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else {
      drawEmbers(state);
      drawPickups(state);
      drawEnemies(state);
      drawBullets(state);
      drawPlayer(state);
      drawParticles(state);
      drawTexts(state);
      drawHud(state, best);
      if (state.banner) drawBanner(state.banner);
      drawToasts(state);
      if (screen === SCREEN_PAUSED) drawPaused();
      if (screen === SCREEN_OVER) drawGameOver(state, best);
    }
  }

  function drawBackground(state) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, '#0a0d24');
    grad.addColorStop(0.6, '#120a2e');
    grad.addColorStop(1, '#05060f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Nebula blobs, fixed in place.
    for (const [x, y, r, color] of [[220, 180, 180, 'rgba(80,40,160,0.20)'], [1050, 420, 200, 'rgba(20,90,140,0.16)'], [640, 90, 150, 'rgba(160,60,120,0.12)']]) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (const s of state.starfield) {
      const alpha = 0.35 + 0.4 * Math.abs(Math.sin(s.twinkle));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#cfe4ff';
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawEmbers(state) {
    for (const m of state.embers) {
      const pulse = 0.75 + 0.25 * Math.sin(m.t * 6);
      const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.radius * 2.2);
      g.addColorStop(0, `rgba(255,215,94,${0.85 * pulse})`);
      g.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPickups(state) {
    for (const pk of state.pickups) {
      const spec = PICKUP_KINDS[pk.kind];
      ctx.save();
      ctx.translate(pk.x, pk.y);
      ctx.fillStyle = 'rgba(5,6,15,0.85)';
      ctx.strokeStyle = spec.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, pk.radius + 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = spec.color;
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(spec.glyph, 0, 1);
      ctx.restore();
    }
  }

  function drawEnemies(state) {
    for (const e of state.enemies) {
      const color = ENEMY_COLORS[e.kind];
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.fillStyle = color;
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.5;
      if (e.kind === 'mote') {
        ctx.rotate(Math.sin(e.t * 2) * 0.3);
        ctx.beginPath();
        ctx.moveTo(0, -e.radius); ctx.lineTo(e.radius, 0); ctx.lineTo(0, e.radius); ctx.lineTo(-e.radius, 0);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (e.kind === 'shard') {
        ctx.rotate(e.t * 3);
        ctx.beginPath();
        ctx.moveTo(0, -e.radius); ctx.lineTo(e.radius * 0.8, e.radius); ctx.lineTo(-e.radius * 0.8, e.radius);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (e.kind === 'weaver') {
        hexPath(e.radius);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#2a0a44';
        ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.45, 0, Math.PI * 2); ctx.fill();
      } else if (e.kind === 'bulwark') {
        octPath(e.radius);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#22303f';
        ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.55, 0, Math.PI * 2); ctx.fill();
      } else {
        starPath(e.radius, 8);
        ctx.fill(); ctx.stroke();
      }
      ctx.restore();
      if (e.maxHp > 1) {
        const w = e.radius * 2;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w, 5);
        ctx.fillStyle = color;
        ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w * (e.hp / e.maxHp), 5);
      }
    }
  }

  function hexPath(r) {
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function octPath(r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function starPath(r, points) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i += 1) {
      const rad = i % 2 === 0 ? r : r * 0.5;
      const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * rad;
      const y = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawBullets(state) {
    for (const b of state.bullets) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(Math.atan2(b.vy, b.vx) + Math.PI / 2);
      ctx.fillStyle = '#7ee7ff';
      ctx.fillRect(-3, -10, 6, 20);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1, -10, 2, 20);
      ctx.restore();
    }
    ctx.fillStyle = '#ff7ad9';
    for (const b of state.enemyBullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer(state) {
    const p = state.player;
    if (p.invuln > 0 && Math.floor(p.invuln * 12) % 2 === 0) return; // mercy blink
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.tilt);
    if (p.shield) {
      ctx.strokeStyle = 'rgba(141,255,158,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius + 12, 0, Math.PI * 2);
      ctx.stroke();
    }
    const glow = ctx.createRadialGradient(0, 6, 0, 0, 6, 46);
    glow.addColorStop(0, 'rgba(126,231,255,0.5)');
    glow.addColorStop(1, 'rgba(126,231,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 6, 46, 0, Math.PI * 2);
    ctx.fill();
    // The Lumen Skiff: a swept dart with twin wings and a bright core.
    ctx.fillStyle = '#7ee7ff';
    ctx.strokeStyle = '#eafcff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(7, -2);
    ctx.lineTo(20, 12);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 12);
    ctx.lineTo(-7, 8);
    ctx.lineTo(-20, 12);
    ctx.lineTo(-7, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(0, -4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Engine flame.
    ctx.fillStyle = 'rgba(255,170,60,0.85)';
    ctx.beginPath();
    ctx.moveTo(p.x - 4, p.y + 13);
    ctx.lineTo(p.x, p.y + 24 + Math.random() * 6);
    ctx.lineTo(p.x + 4, p.y + 13);
    ctx.closePath();
    ctx.fill();
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, 1 - pt.t / pt.life);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawTexts(state) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of state.texts) {
      ctx.globalAlpha = Math.max(0, 1 - t.t / t.life);
      ctx.font = 'bold 20px sans-serif';
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y - t.t * 30);
    }
    ctx.globalAlpha = 1;
  }

  /** The HUD: score across the top, lives in a corner, wave in the other corner. */
  function drawHud(state, best) {
    ctx.textBaseline = 'alphabetic';
    // Top centre: score, with best beneath it.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(`SCORE ${state.score.toLocaleString('en-US')}`, FIELD.width / 2, 44);
    ctx.fillStyle = '#9fb4c7';
    ctx.font = '16px sans-serif';
    ctx.fillText(`BEST ${Math.max(best, state.score).toLocaleString('en-US')}`, FIELD.width / 2, 68);
    // Top left: lives as hearts, plus a shield pip when one is held.
    ctx.textAlign = 'left';
    ctx.font = '26px sans-serif';
    let hearts = '';
    for (let i = 0; i < state.lives; i += 1) hearts += '♥';
    ctx.fillStyle = '#ff6b81';
    ctx.fillText(hearts, 24, 46);
    if (state.player.shield) {
      ctx.fillStyle = '#8dff9e';
      ctx.font = '20px sans-serif';
      ctx.fillText('⛨ SHIELD', 24, 74);
    }
    // Top right: wave number and hostiles remaining.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd75e';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`WAVE ${Math.max(1, state.wave)}`, FIELD.width - 24, 46);
    ctx.fillStyle = '#9fb4c7';
    ctx.font = '16px sans-serif';
    const left = state.enemies.length + state.spawnQueue.length;
    ctx.fillText(left > 0 ? `HOSTILES ${left}` : 'WAVE CLEAR', FIELD.width - 24, 70);
    // Bottom centre: combo multiplier and its window.
    if (state.multiplier > 1 || state.combo > 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = state.multiplier >= 8 ? '#ff4fd8' : '#ffd75e';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(`COMBO x${state.multiplier}  (${state.combo} hits)`, FIELD.width / 2, FIELD.height - 22);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(FIELD.width / 2 - 90, FIELD.height - 14, 180, 4);
      ctx.fillStyle = '#ffd75e';
      ctx.fillRect(FIELD.width / 2 - 90, FIELD.height - 14, 180 * Math.max(0, state.comboTimer / 2.5), 4);
    }
    // Bottom left: active power-up timers.
    ctx.textAlign = 'left';
    ctx.font = '15px sans-serif';
    let line = FIELD.height - 24;
    const p = state.player;
    const timers = [];
    if (p.rapidTimer > 0) timers.push(['RAPID', '#ffb347', p.rapidTimer]);
    if (p.twinTimer > 0) timers.push(['TWIN', '#7ee7ff', p.twinTimer]);
    if (p.magnetTimer > 0) timers.push(['MAGNET', '#d08dff', p.magnetTimer]);
    for (const [label, color, t] of timers) {
      ctx.fillStyle = color;
      ctx.fillText(`${label} ${Math.ceil(t)}s`, 24, line);
      line -= 20;
    }
    // Mute hint, bottom right.
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(159,180,199,0.7)';
    ctx.font = '13px sans-serif';
    ctx.fillText('P pause · M mute', FIELD.width - 24, FIELD.height - 14);
  }

  function drawBanner(banner) {
    const a = banner.t < 0.3 ? banner.t / 0.3 : banner.t > banner.life - 0.4 ? (banner.life - banner.t) / 0.4 : 1;
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText(banner.text, FIELD.width / 2, 250);
    ctx.fillStyle = '#ffd75e';
    ctx.font = '20px sans-serif';
    ctx.fillText(banner.sub, FIELD.width / 2, 290);
    ctx.globalAlpha = 1;
  }

  function drawToasts(state) {
    ctx.textAlign = 'right';
    let y = 100;
    for (const t of state.toasts) {
      const a = t.t > 2.6 ? (3.2 - t.t) / 0.6 : 1;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = 'rgba(5,6,15,0.8)';
      ctx.fillRect(FIELD.width - 320, y - 18, 296, 34);
      ctx.strokeStyle = '#ffd75e';
      ctx.lineWidth = 1;
      ctx.strokeRect(FIELD.width - 320, y - 18, 296, 34);
      ctx.fillStyle = '#ffd75e';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(`★ ${t.text}`, FIELD.width - 36, y + 5);
      y += 42;
    }
    ctx.globalAlpha = 1;
  }

  function dim() {
    ctx.fillStyle = 'rgba(3,4,10,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(8,10,26,0.92)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#7ee7ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
  }

  function drawTitle(state, best) {
    // Drifting embers behind the title, from the ambient world state.
    drawEmbers(state);
    dim();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd75e';
    ctx.font = 'bold 84px sans-serif';
    ctx.fillText('EMBER HARVEST', FIELD.width / 2, 220);
    ctx.fillStyle = '#7ee7ff';
    ctx.font = '24px sans-serif';
    ctx.fillText('Pilot the Lumen Skiff · harvest the falling embers · break the void shards', FIELD.width / 2, 268);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.fillText('WASD / arrows to fly · mouse steers too · hold SPACE or click to fire', FIELD.width / 2, 330);
    ctx.fillText('Catch embers to score · chain hits for a x8 combo · grab power-ups · survive the waves', FIELD.width / 2, 360);
    if (best > 0) {
      ctx.fillStyle = '#ffd75e';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(`BEST SCORE ${best.toLocaleString('en-US')}`, FIELD.width / 2, 420);
    }
    const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', FIELD.width / 2, 500);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#9fb4c7';
    ctx.font = '15px sans-serif';
    ctx.fillText('An original arcade game · no images, no network, all sound synthesised', FIELD.width / 2, 560);
  }

  function drawPaused() {
    dim();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText('PAUSED', FIELD.width / 2, 330);
    ctx.fillStyle = '#9fb4c7';
    ctx.font = '20px sans-serif';
    ctx.fillText('Press P or Esc to resume · R to restart the run', FIELD.width / 2, 380);
  }

  function drawGameOver(state, best) {
    dim();
    const w = 620;
    const h = 470;
    const x = (FIELD.width - w) / 2;
    const y = 120;
    panel(x, y, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6b81';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText('GAME OVER', FIELD.width / 2, y + 66);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(`FINAL SCORE  ${state.score.toLocaleString('en-US')}`, FIELD.width / 2, y + 122);
    const isBest = state.score >= best && state.score > 0;
    ctx.fillStyle = isBest ? '#ffd75e' : '#9fb4c7';
    ctx.font = isBest ? 'bold 20px sans-serif' : '18px sans-serif';
    ctx.fillText(isBest ? '★ NEW BEST SCORE ★' : `BEST  ${best.toLocaleString('en-US')}`, FIELD.width / 2, y + 156);
    // Stats grid.
    ctx.fillStyle = '#cfe4ff';
    ctx.font = '19px sans-serif';
    const acc = state.stats.shotsFired > 0 ? Math.round((100 * state.stats.shotsHit) / state.stats.shotsFired) : 0;
    const rows = [
      `WAVE REACHED  ${Math.max(1, state.wave)}`,
      `SHARDS DESTROYED  ${state.stats.kills}`,
      `EMBERS HARVESTED  ${state.stats.embers}`,
      `ACCURACY  ${acc}%   ·   MAX COMBO  x${Math.min(8, Math.floor(state.stats.maxCombo / 8) + 1)} (${state.stats.maxCombo} hits)`,
    ];
    rows.forEach((row, i) => ctx.fillText(row, FIELD.width / 2, y + 196 + i * 30));
    // Achievements unlocked this run.
    ctx.fillStyle = '#ffd75e';
    ctx.font = 'bold 17px sans-serif';
    const names = state.achievements.map((id) => achievementById(id)?.name ?? id);
    ctx.fillText(names.length > 0 ? `ACHIEVEMENTS: ${names.join(' · ')}` : 'No achievements this run — the embers wait.', FIELD.width / 2, y + 336);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
    ctx.globalAlpha = blink;
    ctx.fillText('PRESS R FOR AN INSTANT RESTART', FIELD.width / 2, y + 396);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#9fb4c7';
    ctx.font = '15px sans-serif';
    ctx.fillText('or ENTER to launch a fresh run', FIELD.width / 2, y + 428);
  }

  return { draw, resize };
}
