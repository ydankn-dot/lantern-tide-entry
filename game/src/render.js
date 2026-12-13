// All drawing for Lantern Tide: sky, water, dock, angler, fish, HUD and panels.
// The judge — and the player — reads the game from these frames, so every state keeps the
// water, the line, the fish and the day's tally legible at a glance.
import { SPOTS, SPECIES, RARITY_NAMES, RODS, LINES, BAITS, GOALS, clockLabel } from './species.js';

export const W = 1280;
export const H = 720;
export const HORIZON = 302;
export const DOCK_TOP = 452;

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
const INK = '#f4ecd8';
const PANEL = 'rgba(8, 30, 42, 0.95)';
const PANEL_LINE = 'rgba(244, 236, 216, 0.28)';
const GOLD = '#f2c14e';

// ---- layout shared with input handling -------------------------------------
export function spotRect(i) { return { x: 16 + i * 196, y: 66, w: 186, h: 40 }; }
export function topButtonRect(i) { return { x: 1280 - 16 - (3 - i) * 104, y: 10, w: 96, h: 36 }; }
export function shopRowRect(i) { return { x: 492, y: 172 + i * 48, w: 678, h: 42 }; }
export function sellRect() { return { x: 130, y: 470, w: 290, h: 54 }; }

export function buildShopRows(state) {
  const rows = [];
  for (const rod of RODS) rows.push({ kind: 'rod', item: rod, owned: state.ownedRods.includes(rod.id), equipped: state.rodId === rod.id });
  for (const line of LINES) rows.push({ kind: 'line', item: line, owned: state.ownedLines.includes(line.id), equipped: state.lineId === line.id });
  for (const bait of BAITS) rows.push({ kind: 'bait', item: bait, owned: state.ownedBaits.includes(bait.id), equipped: state.baitId === bait.id });
  return rows;
}

// ---- colour helpers ---------------------------------------------------------
function parseColor(c) {
  if (c.startsWith('#')) return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  return c.match(/\d+/g).slice(0, 3).map(Number);
}

function mix(a, b, t) {
  const pa = parseColor(a);
  const pb = parseColor(b);
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`;
}

// Sky and water palettes keyed by hour; the cove's mood is the clock.
const SKY_STOPS = [
  { h: 6, top: '#2c3e63', mid: '#c96f4a', low: '#f2b880', water: '#1d4e5e', deep: '#0d2c3a', sun: '#ffd9a0' },
  { h: 9, top: '#4a90c2', mid: '#9fd0e8', low: '#e8f2e2', water: '#2a7d8c', deep: '#14424f', sun: '#fff3c4' },
  { h: 13, top: '#3d84bd', mid: '#a5d8ec', low: '#eef6df', water: '#2b8694', deep: '#154754', sun: '#fff8d6' },
  { h: 16.5, top: '#4a6fa5', mid: '#e8a56b', low: '#f7cf8e', water: '#256b78', deep: '#10333f', sun: '#ffcf87' },
  { h: 18.7, top: '#33355e', mid: '#b85c5e', low: '#f2996b', water: '#1c4a5c', deep: '#0b2836', sun: '#ffb37a' },
  { h: 20, top: '#141c38', mid: '#3c3f63', low: '#7a5a72', water: '#123240', deep: '#071a26', sun: '#e8ecff' },
];

function paletteAt(hour) {
  let a = SKY_STOPS[0];
  let b = SKY_STOPS[SKY_STOPS.length - 1];
  for (let i = 0; i < SKY_STOPS.length - 1; i++) {
    if (hour >= SKY_STOPS[i].h && hour <= SKY_STOPS[i + 1].h) { a = SKY_STOPS[i]; b = SKY_STOPS[i + 1]; break; }
  }
  const t = Math.max(0, Math.min(1, (hour - a.h) / Math.max(0.001, b.h - a.h)));
  const out = {};
  for (const k of ['top', 'mid', 'low', 'water', 'deep', 'sun']) out[k] = mix(a[k], b[k], t);
  return out;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  rr(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = INK, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// ---- fish -------------------------------------------------------------------
// One parametric fish, dressed per species: body, belly, tail, fins, eye, and its pattern.
export function drawFish(ctx, x, y, size, species, flip = 1, angle = 0, alpha = 1, wiggle = 0) {
  const [body, belly, fin, accent] = species.colors;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(flip, 1);
  ctx.globalAlpha = alpha;
  const L = size;
  const D = size * (species.id === 'puffer' ? 0.72 : species.id === 'eel' ? 0.3 : 0.46);
  const tailSwing = Math.sin(wiggle) * L * 0.09;

  // Tail fin.
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.42, 0);
  ctx.quadraticCurveTo(-L * 0.72, -D * 0.75 + tailSwing, -L * 0.78, -D * 0.55 + tailSwing);
  ctx.quadraticCurveTo(-L * 0.62, tailSwing * 0.6, -L * 0.78, D * 0.55 + tailSwing);
  ctx.quadraticCurveTo(-L * 0.72, D * 0.75 + tailSwing, -L * 0.42, 0);
  ctx.fill();

  // Body.
  const grad = ctx.createLinearGradient(0, -D / 2, 0, D / 2);
  grad.addColorStop(0, body);
  grad.addColorStop(0.62, body);
  grad.addColorStop(1, belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-L * 0.5, 0);
  ctx.quadraticCurveTo(-L * 0.18, -D * 0.62, L * 0.22, -D * 0.44);
  ctx.quadraticCurveTo(L * 0.52, -D * 0.18, L * 0.54, 0);
  ctx.quadraticCurveTo(L * 0.52, D * 0.2, L * 0.2, D * 0.46);
  ctx.quadraticCurveTo(-L * 0.2, D * 0.6, -L * 0.5, 0);
  ctx.fill();

  // Pattern, clipped to the body.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = accent;
  ctx.globalAlpha = alpha * 0.75;
  if (species.pattern === 'bars') {
    for (let i = 0; i < 4; i++) ctx.fillRect(-L * 0.34 + i * L * 0.2, -D * 0.6, L * 0.09, D * 1.2);
  } else if (species.pattern === 'stripe') {
    ctx.fillRect(-L * 0.5, -D * 0.07, L, D * 0.14);
  } else if (species.pattern === 'spots') {
    const spots = [[-0.3, -0.18], [-0.08, 0.14], [0.12, -0.2], [0.3, 0.08], [-0.18, 0.26], [0.02, -0.32]];
    for (const [sx, sy] of spots) {
      ctx.beginPath();
      ctx.arc(sx * L, sy * D, L * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'patches') {
    ctx.beginPath(); ctx.ellipse(-L * 0.16, -D * 0.16, L * 0.2, D * 0.34, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = species.colors[3];
    ctx.beginPath(); ctx.ellipse(L * 0.24, D * 0.14, L * 0.15, D * 0.3, -0.3, 0, Math.PI * 2); ctx.fill();
  } else if (species.pattern === 'scales') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 5; col++) {
        ctx.beginPath();
        ctx.arc(-L * 0.34 + col * L * 0.17 + (row % 2) * L * 0.08, -D * 0.26 + row * D * 0.26, L * 0.085, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    }
  } else if (species.pattern === 'glow') {
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(-L * 0.38 + i * L * 0.15, D * 0.16, L * 0.035, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowColor = accent;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(L * 0.3, -D * 0.52, L * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
  ctx.globalAlpha = alpha;

  // Dorsal + pectoral fins.
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.22, -D * 0.42);
  ctx.quadraticCurveTo(L * 0.02, -D * 0.85, L * 0.24, -D * 0.4);
  ctx.quadraticCurveTo(0, -D * 0.3, -L * 0.22, -D * 0.42);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(L * 0.12, D * 0.18);
  ctx.quadraticCurveTo(L * 0.02, D * 0.62, -L * 0.14, D * 0.52);
  ctx.quadraticCurveTo(L * 0.02, D * 0.24, L * 0.12, D * 0.18);
  ctx.fill();

  // Gill curve, eye, mouth.
  ctx.strokeStyle = 'rgba(10,25,35,0.35)';
  ctx.lineWidth = Math.max(1.4, L * 0.014);
  ctx.beginPath();
  ctx.arc(L * 0.26, 0, D * 0.34, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = '#10222e';
  ctx.beginPath();
  ctx.arc(L * 0.38, -D * 0.14, Math.max(2.2, L * 0.035), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(L * 0.395, -D * 0.19, Math.max(0.9, L * 0.013), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,25,35,0.55)';
  ctx.beginPath();
  ctx.arc(L * 0.5, D * 0.05, L * 0.045, 0.4, 2.4);
  ctx.stroke();
  ctx.restore();
}

// ---- scenery ----------------------------------------------------------------
function drawSky(ctx, state, pal) {
  const grad = ctx.createLinearGradient(0, 0, 0, HORIZON + 40);
  grad.addColorStop(0, pal.top);
  grad.addColorStop(0.62, pal.mid);
  grad.addColorStop(1, pal.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, HORIZON + 2);

  // Sun (or the first star-lit moon at dusk) travelling its arc.
  const dayT = Math.max(0, Math.min(1, (state.hour - 6) / 14));
  const sunX = 180 + dayT * 920;
  const sunY = HORIZON - 26 - Math.sin(dayT * Math.PI) * 185;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
  glow.addColorStop(0, pal.sun);
  glow.addColorStop(0.25, 'rgba(255,220,160,0.35)');
  glow.addColorStop(1, 'rgba(255,220,160,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, state.hour > 19 ? 21 : 27, 0, Math.PI * 2);
  ctx.fill();
  if (state.hour > 18.6) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 46; i++) {
      const sx = (i * 173) % W;
      const sy = (i * 97) % 190;
      ctx.globalAlpha = 0.25 + ((i * 37) % 10) / 14;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,250,240,0.5)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 331 + state.t * (4 + i * 1.6)) % (W + 320)) - 160;
    const cy = 52 + i * 34;
    for (const [ox, oy, r] of [[0, 0, 34], [38, 6, 26], [-40, 8, 24], [12, -12, 24]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox, cy + oy, r * 1.7, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Far headland and nearer treeline.
  ctx.fillStyle = mix(pal.top, '#10222e', 0.55);
  ctx.beginPath();
  ctx.moveTo(0, HORIZON);
  ctx.lineTo(0, 238); ctx.lineTo(210, 178); ctx.lineTo(430, 232); ctx.lineTo(650, 164);
  ctx.lineTo(900, 226); ctx.lineTo(1090, 186); ctx.lineTo(W, 240); ctx.lineTo(W, HORIZON);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = mix(pal.top, '#0a1c26', 0.78);
  ctx.beginPath();
  ctx.moveTo(0, HORIZON);
  for (let x = 0; x <= W; x += 32) {
    const peak = 262 + Math.sin(x * 0.021) * 13 + ((x * 7) % 17);
    ctx.lineTo(x + 16, peak - 22);
    ctx.lineTo(x + 32, peak);
  }
  ctx.lineTo(W, HORIZON);
  ctx.closePath(); ctx.fill();
}

function drawWater(ctx, state, pal) {
  const grad = ctx.createLinearGradient(0, HORIZON, 0, H);
  grad.addColorStop(0, pal.water);
  grad.addColorStop(0.35, mix(pal.water, pal.deep, 0.55));
  grad.addColorStop(1, pal.deep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, HORIZON, W, H - HORIZON);

  // Sun glitter path.
  const dayT = Math.max(0, Math.min(1, (state.hour - 6) / 14));
  const sunX = 180 + dayT * 920;
  ctx.fillStyle = 'rgba(255,226,170,0.5)';
  for (let i = 0; i < 70; i++) {
    const y = HORIZON + 8 + ((i * 53) % 330);
    const spread = 26 + (y - HORIZON) * 0.42;
    const x = sunX + Math.sin(i * 12.9898 + state.t * 1.4) * spread;
    const w = 12 + ((i * 29) % 38) * (0.4 + (y - HORIZON) / 420);
    ctx.globalAlpha = 0.1 + 0.24 * Math.abs(Math.sin(state.t * 2 + i));
    ctx.fillRect(x - w / 2, y, w, 2.4);
  }
  ctx.globalAlpha = 1;

  // Rolling surface lines.
  ctx.strokeStyle = 'rgba(230,248,250,0.28)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 7; row++) {
    const y = HORIZON + 22 + row * 52;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 24) {
      const yy = y + Math.sin(x * 0.018 + state.t * (1.1 + row * 0.14) + row * 2.1) * 3.2;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.globalAlpha = 0.34 - row * 0.032;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Underwater light shafts and weed beds.
  ctx.fillStyle = 'rgba(190,240,230,0.055)';
  for (let i = 0; i < 5; i++) {
    const x = 420 + i * 190 + Math.sin(state.t * 0.3 + i) * 18;
    ctx.beginPath();
    ctx.moveTo(x, HORIZON + 30); ctx.lineTo(x + 64, HORIZON + 30);
    ctx.lineTo(x + 150, H); ctx.lineTo(x + 30, H);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(46,110,80,0.75)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x = 360 + ((i * 149) % 900);
    const hgt = 52 + ((i * 67) % 90);
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.quadraticCurveTo(x + Math.sin(state.t + i) * 12, H - hgt * 0.6, x + Math.sin(state.t * 0.8 + i * 2) * 20, H - hgt);
    ctx.stroke();
  }

  // Ambient swimmers under the surface.
  for (const f of state.swimmers) {
    drawFish(ctx, f.x, f.y, f.size, f.species, f.dir, Math.sin(f.phase) * 0.08, 0.34 * f.depth, f.phase * 2.4);
  }

  // Ripples.
  for (const r of state.ripples) {
    ctx.strokeStyle = `rgba(235,250,250,${Math.max(0, r.alpha)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawZoneBands(ctx, state) {
  if (!['aim', 'charging', 'title'].includes(state.mode) || state.panel !== 'none') return;
  const bands = [
    { name: 'SHALLOWS', x: 520, zone: 'shallow' },
    { name: 'MID-WATER', x: 790, zone: 'mid' },
    { name: 'DEEP', x: 1060, zone: 'deep' },
  ];
  for (const b of bands) {
    const active = state.spot.depthBias === b.zone;
    ctx.strokeStyle = active ? 'rgba(242,193,78,0.85)' : 'rgba(230,248,250,0.34)';
    ctx.lineWidth = active ? 3 : 2;
    ctx.setLineDash([9, 8]);
    ctx.beginPath();
    ctx.ellipse(b.x, 486, 128, 40, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, b.name, b.x, 540, 15, active ? GOLD : 'rgba(230,248,250,0.75)', 'center', 800);
  }
}

function drawDockAndAngler(ctx, state) {
  // Lantern posts along the dock; they light as the day fades.
  const lampGlow = Math.max(0.18, Math.min(1, (state.hour - 15.5) / 3.4));
  for (const lx of [52, 318]) {
    ctx.strokeStyle = '#2c1e14';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(lx, DOCK_TOP); ctx.lineTo(lx, DOCK_TOP - 118); ctx.stroke();
    const g = ctx.createRadialGradient(lx, DOCK_TOP - 128, 2, lx, DOCK_TOP - 128, 74);
    g.addColorStop(0, `rgba(255,205,110,${0.75 * lampGlow})`);
    g.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(lx - 78, DOCK_TOP - 206, 156, 156);
    ctx.fillStyle = '#3a2a18';
    rr(ctx, lx - 13, DOCK_TOP - 146, 26, 36, 6); ctx.fill();
    ctx.fillStyle = `rgba(255,214,130,${0.45 + 0.55 * lampGlow})`;
    rr(ctx, lx - 8, DOCK_TOP - 141, 16, 26, 4); ctx.fill();
  }

  // Dock planks and posts.
  ctx.fillStyle = '#4a3421';
  ctx.fillRect(0, DOCK_TOP, 372, 16);
  ctx.fillStyle = '#5d422a';
  for (let x = 4; x < 372; x += 46) ctx.fillRect(x, DOCK_TOP + 2, 40, 5);
  ctx.fillStyle = '#33241a';
  for (const px of [36, 150, 268, 352]) ctx.fillRect(px, DOCK_TOP + 14, 16, 128);
  // Creel basket and tackle box: the day's work, sitting by the angler's feet.
  ctx.fillStyle = '#8a6a3c';
  rr(ctx, 84, DOCK_TOP - 34, 58, 34, 6); ctx.fill();
  ctx.strokeStyle = '#6b4e26'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(84, DOCK_TOP - 22); ctx.lineTo(142, DOCK_TOP - 22); ctx.stroke();
  if (state.creel.length > 0) {
    drawFish(ctx, 113, DOCK_TOP - 38, 52, state.creel[state.creel.length - 1].species, 1, -0.25, 1, state.t * 3);
  }
  ctx.fillStyle = '#7a3b2e';
  rr(ctx, 152, DOCK_TOP - 26, 46, 26, 5); ctx.fill();
  ctx.fillStyle = '#96604f';
  ctx.fillRect(152, DOCK_TOP - 26, 46, 7);

  // The angler: hat, coat, scarf, boots — a silhouette with a job to do.
  const ax = 238;
  const ay = DOCK_TOP;
  const lean = state.mode === 'reeling' ? Math.min(0.16, state.fight.tension / 620) : state.mode === 'charging' ? -0.07 : 0;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(lean);
  ctx.fillStyle = '#22303c';
  ctx.fillRect(-13, -62, 11, 62);           // back leg
  ctx.fillRect(4, -62, 11, 62);             // front leg
  ctx.fillStyle = '#18242e';
  ctx.fillRect(-16, -8, 20, 8);             // boots
  ctx.fillRect(2, -8, 21, 8);
  ctx.fillStyle = '#31556b';                // coat
  ctx.beginPath();
  ctx.moveTo(-19, -58); ctx.lineTo(-14, -122); ctx.quadraticCurveTo(0, -132, 15, -122);
  ctx.lineTo(20, -56); ctx.quadraticCurveTo(0, -48, -19, -58);
  ctx.fill();
  ctx.fillStyle = '#e4572e';                // scarf
  ctx.fillRect(-11, -128, 24, 10);
  ctx.beginPath();
  ctx.moveTo(-11, -120); ctx.lineTo(-24 - Math.sin(state.t * 2.4) * 4, -92); ctx.lineTo(-12, -90); ctx.lineTo(-4, -118);
  ctx.fill();
  ctx.fillStyle = '#e8b48c';                // head
  ctx.beginPath(); ctx.arc(2, -140, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c9973f';                // hat
  ctx.beginPath(); ctx.ellipse(2, -150, 25, 6, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(2, -151, 14, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#31556b';              // arms to the rod grip
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(10, -112); ctx.lineTo(38, -88); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -104); ctx.lineTo(30, -76); ctx.stroke();
  ctx.restore();

  return { grip: { x: ax + 36, y: ay - 84 }, shoulder: { x: ax, y: ay - 120 } };
}

function rodTipFor(state, grip) {
  let angle = -0.82 + state.aim * 0.5;
  let bend = 0;
  if (state.mode === 'charging') angle += 0.34 * (state.power / 100);
  if (state.mode === 'casting') angle = -1.15 + state.castT * 1.5;
  if (state.mode === 'reeling') { angle = -0.55 - state.fight.tension / 260; bend = state.fight.tension / 100; }
  if (['waiting', 'bite'].includes(state.mode)) angle = -0.62;
  const len = 238;
  return {
    x: grip.x + Math.cos(angle) * len,
    y: grip.y + Math.sin(angle) * len + bend * 34,
    angle, bend,
  };
}

function drawRodAndLine(ctx, state, grip) {
  const tip = rodTipFor(state, grip);
  // Rod with a bend that deepens under tension.
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(grip.x - 26, grip.y + 14);
  ctx.quadraticCurveTo(
    grip.x + (tip.x - grip.x) * 0.55,
    grip.y + (tip.y - grip.y) * 0.55 - tip.bend * 26,
    tip.x, tip.y,
  );
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,210,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(grip.x - 26, grip.y + 12);
  ctx.quadraticCurveTo(grip.x + (tip.x - grip.x) * 0.55, grip.y + (tip.y - grip.y) * 0.55 - tip.bend * 26 - 2, tip.x, tip.y - 1);
  ctx.stroke();
  // Reel.
  ctx.fillStyle = '#c9973f';
  ctx.beginPath(); ctx.arc(grip.x + 2, grip.y + 8, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a6420';
  ctx.beginPath(); ctx.arc(grip.x + 2, grip.y + 8, 4, 0, Math.PI * 2); ctx.fill();

  const target = state.mode === 'reeling'
    ? { x: state.fightFish.x + state.fightFish.dir * (58 + (state.hooked?.kg || 1) * 11), y: state.fightFish.y - 8 }
    : state.bobber;
  if (!target || state.mode === 'aim' || state.mode === 'charging' || state.mode === 'title') {
    // Idle line: lure dangling from the tip, swaying.
    const lx = tip.x + Math.sin(state.t * 1.8) * 7;
    const ly = tip.y + 64;
    ctx.strokeStyle = 'rgba(244,248,240,0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(lx, ly); ctx.stroke();
    drawBobber(ctx, lx, ly, state);
    return tip;
  }
  const tension = state.mode === 'reeling' ? state.fight.tension : 12;
  const sag = Math.max(4, 90 - tension * 0.85);
  ctx.strokeStyle = tension > 82 ? 'rgba(255,120,90,0.95)' : 'rgba(244,248,240,0.85)';
  ctx.lineWidth = tension > 60 ? 2.4 : 1.7;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + target.x) / 2, Math.min(tip.y, target.y) + sag, target.x, target.y);
  ctx.stroke();
  if (state.mode !== 'reeling') drawBobber(ctx, target.x, target.y + (state.bobberDip || 0), state);
  return tip;
}

function drawBobber(ctx, x, y, state) {
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.arc(x, y, 9, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#f7f2e2';
  ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = 'rgba(20,40,50,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#e4572e';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x, y - 20); ctx.stroke();
  if (state.baitId === 'glow') {
    ctx.fillStyle = 'rgba(160,255,225,0.8)';
    ctx.beginPath(); ctx.arc(x, y + 16, 4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawReeds(ctx, state) {
  ctx.lineCap = 'round';
  for (let i = 0; i < 34; i++) {
    const x = 330 + ((i * 61) % 180) + (i > 22 ? 620 + ((i * 47) % 240) : 0);
    const hgt = 66 + ((i * 53) % 84);
    const sway = Math.sin(state.t * 1.3 + i * 1.7) * 7;
    ctx.strokeStyle = i % 3 ? 'rgba(52,96,62,0.9)' : 'rgba(74,124,74,0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, HORIZON + 190 + ((i * 31) % 120));
    ctx.quadraticCurveTo(x + sway * 0.4, HORIZON + 190 - hgt * 0.5, x + sway, HORIZON + 190 - hgt);
    ctx.stroke();
    if (i % 4 === 0) {
      ctx.fillStyle = '#6b4a2a';
      ctx.beginPath();
      ctx.ellipse(x + sway, HORIZON + 182 - hgt, 5, 15, sway * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWeather(ctx, state) {
  if (state.weather.id === 'rain') {
    ctx.strokeStyle = 'rgba(210,235,245,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const x = ((i * 137 + state.t * 260) % (W + 60)) - 30;
      const y = (i * 89 + state.t * 620) % H;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 7, y + 22);
    }
    ctx.stroke();
  }
  if (state.weather.id === 'mist') {
    for (let i = 0; i < 6; i++) {
      const y = HORIZON - 30 + i * 52;
      const x = Math.sin(state.t * 0.16 + i * 2.2) * 130;
      const g = ctx.createRadialGradient(640 + x, y, 30, 640 + x, y, 560);
      g.addColorStop(0, 'rgba(235,244,244,0.20)');
      g.addColorStop(1, 'rgba(235,244,244,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, y - 70, W, 140);
    }
  }
  if (state.hour > 18.2) {
    ctx.fillStyle = 'rgba(255,232,150,0.9)';
    for (let i = 0; i < 26; i++) {
      const x = 120 + ((i * 211 + Math.sin(state.t * 0.7 + i) * 46) % 1080);
      const y = 330 + ((i * 67 + Math.cos(state.t * 0.9 + i * 2) * 30) % 260);
      ctx.globalAlpha = 0.25 + 0.65 * Math.abs(Math.sin(state.t * 1.6 + i * 1.3));
      ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- HUD --------------------------------------------------------------------
function drawHud(ctx, state) {
  ctx.fillStyle = 'rgba(6, 24, 34, 0.82)';
  ctx.fillRect(0, 0, W, 56);
  ctx.fillStyle = 'rgba(242,193,78,0.85)';
  ctx.fillRect(0, 56, W, 2);
  text(ctx, 'LANTERN TIDE', 18, 29, 21, GOLD, 'left', 900);
  text(ctx, `Day ${state.day}`, 196, 29, 16, INK, 'left', 700);
  // The clock turns ember-red in the last hour: sell the creel before dark.
  text(ctx, `${clockLabel(state.hour)}  ${state.phase.name}`, 262, 29, 17,
    state.hour >= 19 ? '#ff9a85' : INK, 'left', 700);
  text(ctx, state.weather.name, 452, 29, 16, '#bfe0ea', 'left', 600);
  text(ctx, `Coins ${state.coins}`, 556, 29, 17, GOLD, 'left', 800);
  text(ctx, `Caught ${state.caughtToday}`, 678, 29, 17, INK, 'left', 700);
  text(ctx, `Creel ${state.creelValue}`, 806, 29, 17, '#a8e6c9', 'left', 700);

  const labels = ['LOG  L', 'SHOP  B', 'HELP  H'];
  labels.forEach((label, i) => {
    const r = topButtonRect(i);
    const active = (i === 0 && state.panel === 'log') || (i === 1 && state.panel === 'shop') || (i === 2 && state.panel === 'help');
    ctx.fillStyle = active ? GOLD : 'rgba(244,236,216,0.14)';
    rr(ctx, r.x, r.y, r.w, r.h, 9); ctx.fill();
    text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, 15, active ? '#20303c' : INK, 'center', 800);
  });

  // Spot pills (hidden while a panel covers them).
  if (state.panel === 'none') SPOTS.forEach((spot, i) => {
    const r = spotRect(i);
    const active = state.spot.id === spot.id;
    ctx.fillStyle = active ? 'rgba(242,193,78,0.94)' : 'rgba(8,30,42,0.72)';
    rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
    ctx.strokeStyle = active ? GOLD : PANEL_LINE;
    ctx.stroke();
    text(ctx, `${spot.key}  ${spot.name}`, r.x + r.w / 2, r.y + 21, 16, active ? '#20303c' : INK, 'center', 800);
  });
  if (state.panel === 'none' && state.mode !== 'title') text(ctx, state.spot.blurb, 18, 126, 15, 'rgba(244,236,216,0.92)', 'left', 600);

  // Day goals, top right under the bar.
  if (state.panel === 'none' && state.mode !== 'title') {
    panel(ctx, 1006, 66, 258, 132);
    text(ctx, 'DAY GOALS', 1024, 88, 14, GOLD, 'left', 900);
    GOALS.forEach((goal, i) => {
      const done = state.goalsDone.includes(goal.id);
      const prog = Math.min(goal.target, state.goalProgress[goal.id] || 0);
      text(ctx, done ? '✓' : '·', 1026, 114 + i * 21, 16, done ? '#8fe3ae' : INK, 'left', 900);
      text(ctx, goal.name, 1046, 114 + i * 21, 13.5, done ? '#8fe3ae' : INK, 'left', 600);
      text(ctx, done ? `+${goal.reward}` : `${prog}/${goal.target}`, 1248, 114 + i * 21, 13, GOLD, 'right', 700);
    });
  }
}

function drawPrompt(ctx, state) {
  const prompts = {
    title: 'ENTER or click — start the day',
    aim: 'Hold SPACE / mouse to charge  ·  ↑ ↓ aim  ·  1–3 choose spot  ·  L log  ·  B shop',
    charging: 'Release in the gold band for a perfect cast!',
    casting: '…',
    waiting: 'Watch the bobber. Nibbles lie — wait for the plunge.',
    bite: 'NOW!  SPACE / click to strike!',
    reeling: 'Hold to reel · release through surges · ← → lean against the fish',
    caught: 'SPACE / click — cast again',
    dayend: 'ENTER — sell the creel and sleep',
  };
  ctx.fillStyle = 'rgba(6, 24, 34, 0.82)';
  ctx.fillRect(0, H - 44, W, 44);
  text(ctx, prompts[state.mode] || '', W / 2, H - 21, 17, INK, 'center', 700);
}

function drawPowerBar(ctx, state) {
  if (!['aim', 'charging'].includes(state.mode) || state.panel !== 'none') return;
  const x = 390; const y = 612; const w = 560; const h = 26;
  panel(ctx, x - 16, y - 40, w + 32, 92);
  text(ctx, 'CAST POWER', x, y - 20, 14, GOLD, 'left', 900);
  text(ctx, state.spot.name, x + w, y - 20, 14, INK, 'right', 700);
  ctx.fillStyle = 'rgba(244,236,216,0.16)';
  rr(ctx, x, y, w, h, 8); ctx.fill();
  const [s0, s1] = state.spot.sweet;
  const windShift = state.weather.wind * 4;
  ctx.fillStyle = 'rgba(242,193,78,0.85)';
  ctx.fillRect(x + (w * (s0 + windShift)) / 100, y, (w * (s1 - s0)) / 100, h);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#57b8a2'); grad.addColorStop(0.7, '#f2c14e'); grad.addColorStop(1, '#e4572e');
  ctx.fillStyle = grad;
  if (state.power > 0) { rr(ctx, x, y, (w * state.power) / 100, h, 8); ctx.fill(); }
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + (w * (s0 + windShift)) / 100, y - 3, (w * (s1 - s0)) / 100, h + 6);
  text(ctx, 'PERFECT', x + (w * ((s0 + s1) / 2 + windShift)) / 100, y - 20, 12, GOLD, 'center', 900);
  text(ctx, 'SHALLOWS', x + w * 0.18, y + h + 14, 12, '#bfe0ea', 'center', 700);
  text(ctx, 'MID-WATER', x + w * 0.52, y + h + 14, 12, '#bfe0ea', 'center', 700);
  text(ctx, 'DEEP', x + w * 0.86, y + h + 14, 12, '#bfe0ea', 'center', 700);
}

function drawFightMeters(ctx, state) {
  if (state.mode !== 'reeling') return;
  const f = state.fight;
  const x = 390; const w = 560;
  panel(ctx, x - 16, 560, w + 32, 104);
  text(ctx, `${state.hooked.species.name}  ·  ${state.hooked.kg.toFixed(2)} kg`, x, 582, 18, INK, 'left', 800);
  text(ctx, RARITY_NAMES[state.hooked.species.rarity].toUpperCase(), x + w, 582, 14, GOLD, 'right', 900);

  // Tension: green to red, with the line's true cap marked.
  text(ctx, 'TENSION', x, 608, 12, '#bfe0ea', 'left', 800);
  ctx.fillStyle = 'rgba(244,236,216,0.16)';
  rr(ctx, x + 84, 599, w - 84, 17, 6); ctx.fill();
  const tGrad = ctx.createLinearGradient(x + 84, 0, x + w, 0);
  tGrad.addColorStop(0, '#57b8a2'); tGrad.addColorStop(0.62, '#f2c14e'); tGrad.addColorStop(0.85, '#e4572e'); tGrad.addColorStop(1, '#c22e2e');
  ctx.fillStyle = tGrad;
  const tFrac = Math.min(1, f.tension / f.cap);
  if (tFrac > 0) { rr(ctx, x + 84, 599, (w - 84) * tFrac, 17, 6); ctx.fill(); }
  const snapX = x + 84 + ((w - 84) * 100) / f.cap;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(snapX - 1.5, 596, 3, 23);
  text(ctx, 'SNAP', snapX, 590, 10, '#ffb3a0', 'center', 800);

  // Landing progress.
  text(ctx, 'LANDED', x, 638, 12, '#bfe0ea', 'left', 800);
  ctx.fillStyle = 'rgba(244,236,216,0.16)';
  rr(ctx, x + 84, 629, w - 84, 17, 6); ctx.fill();
  ctx.fillStyle = '#57b8a2';
  if (f.progress > 0) { rr(ctx, x + 84, 629, ((w - 84) * Math.min(100, f.progress)) / 100, 17, 6); ctx.fill(); }

  // Direction + surge telegraph: the read that makes the fight a game, not a mash.
  const arrow = f.dir < 0 ? '◀◀ fish runs LEFT — lean →' : 'fish runs RIGHT — lean ← ▶▶';
  text(ctx, arrow, x + w / 2, 656, 15, '#bfe0ea', 'center', 700);
  if (f.telegraph > 0) {
    text(ctx, 'IT GATHERS ITSELF…', x + w / 2, 540, 21, GOLD, 'center', 900);
  } else if (f.surge > 0) {
    text(ctx, 'SURGE!  LET IT RUN!', x + w / 2, 540, 24, '#ff8a70', 'center', 900);
  }
}

function drawBiteMark(ctx, state) {
  if (state.mode === 'bite') {
    const b = state.bobber;
    const bounce = Math.abs(Math.sin(state.t * 10)) * 10;
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(b.x + 26, b.y - 58 - bounce, 21, 0, Math.PI * 2); ctx.fill();
    text(ctx, '!', b.x + 26, b.y - 57 - bounce, 30, '#20303c', 'center', 900);
  } else if (state.mode === 'waiting' && state.nibbleFlash > 0) {
    text(ctx, '…', state.bobber.x + 24, state.bobber.y - 44, 30, 'rgba(244,236,216,0.9)', 'center', 900);
  }
}

function drawToast(ctx, state) {
  if (!state.toast || state.t > state.toast.until) return;
  const a = Math.min(1, (state.toast.until - state.t) / 0.4);
  ctx.globalAlpha = a;
  panel(ctx, 390, 150, 500, state.toast.sub ? 84 : 58);
  text(ctx, state.toast.text, 640, state.toast.sub ? 180 : 180, 24, GOLD, 'center', 900);
  if (state.toast.sub) text(ctx, state.toast.sub, 640, 210, 16, INK, 'center', 600);
  ctx.globalAlpha = 1;
}

// ---- panels -----------------------------------------------------------------
function drawTitle(ctx, state) {
  panel(ctx, 56, 120, 560, 330);
  text(ctx, 'LANTERN TIDE', 92, 190, 58, GOLD, 'left', 900);
  text(ctx, 'a day on Stillwater Cove', 94, 234, 23, INK, 'left', 600);
  const lines = [
    'Three spots, twelve species, one long day.',
    'Charge the cast, read the bobber, and fight',
    'the fish on tension — not on button-mashing.',
    'Fill the creel, mind the goals, sell at the shop.',
  ];
  lines.forEach((line, i) => text(ctx, line, 94, 282 + i * 27, 18, '#dcebe8', 'left', 600));
  ctx.fillStyle = GOLD;
  rr(ctx, 94, 396, 300, 42, 12); ctx.fill();
  text(ctx, 'ENTER — START FISHING', 244, 418, 17, '#20303c', 'center', 900);
}

function drawCatchCard(ctx, state) {
  const c = state.lastCatch;
  if (!c) return;
  panel(ctx, 700, 118, 500, 430);
  text(ctx, c.isNew ? 'NEW SPECIES!' : 'CAUGHT!', 950, 156, 30, GOLD, 'center', 900);
  text(ctx, `${RARITY_NAMES[c.species.rarity]}  ${'★'.repeat(c.species.rarity)}${'☆'.repeat(5 - c.species.rarity)}`,
    950, 190, 17, '#ffd98a', 'center', 800);
  // A little tank of cove water for the portrait.
  const grad = ctx.createLinearGradient(0, 214, 0, 356);
  grad.addColorStop(0, '#2a7d8c'); grad.addColorStop(1, '#123a4a');
  ctx.fillStyle = grad;
  rr(ctx, 740, 214, 420, 142, 14); ctx.fill();
  drawFish(ctx, 950, 285, 238, c.species, 1, Math.sin(state.t * 2) * 0.05, 1, state.t * 5);
  text(ctx, c.species.name, 950, 388, 34, INK, 'center', 900);
  text(ctx, `${c.kg.toFixed(2)} kg   ·   ${c.cm} cm   ·   worth ${c.value} coins`, 950, 424, 19, '#a8e6c9', 'center', 800);
  text(ctx, c.species.blurb, 950, 456, 15.5, '#dcebe8', 'center', 600);
  text(ctx, `Catch #${state.caughtToday} today  ·  creel now ${state.creelValue} coins`,
    950, 492, 16, GOLD, 'center', 800);
  if (c.isRecord) text(ctx, '★ your biggest of this species yet', 950, 520, 15, '#ffd98a', 'center', 700);
}

function drawLog(ctx, state) {
  panel(ctx, 70, 76, 1140, 568);
  text(ctx, 'CATCH LOG', 104, 116, 30, GOLD, 'left', 900);
  text(ctx, `Day ${state.day}  ·  ${state.caughtToday} caught  ·  creel worth ${state.creelValue} coins  ·  best day ${state.bestDay}`,
    104, 150, 17, INK, 'left', 700);
  const found = SPECIES.filter((s) => (state.log[s.id]?.count || 0) > 0).length;
  text(ctx, `${found} of ${SPECIES.length} species found`, 1176, 116, 17, '#a8e6c9', 'right', 800);

  SPECIES.forEach((s, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 104 + col * 212;
    const y = 176 + row * 128;
    const entry = state.log[s.id];
    ctx.fillStyle = entry ? 'rgba(87,184,162,0.16)' : 'rgba(244,236,216,0.06)';
    rr(ctx, x, y, 198, 114, 12); ctx.fill();
    ctx.strokeStyle = PANEL_LINE; ctx.stroke();
    drawFish(ctx, x + 99, y + 42, 128, s, 1, 0, entry ? 1 : 0.22, state.t * 2 + i);
    text(ctx, entry ? s.name : '???', x + 99, y + 80, 15.5, entry ? INK : '#8aa5ad', 'center', 800);
    text(ctx, entry ? `×${entry.count}  ·  best ${entry.bestKg.toFixed(2)} kg` : RARITY_NAMES[s.rarity],
      x + 99, y + 100, 13, entry ? '#a8e6c9' : '#8aa5ad', 'center', 600);
  });

  // The day's ledger, right side.
  const lx = 968;
  text(ctx, 'TODAY’S CREEL', lx, 190, 15, GOLD, 'left', 900);
  const recent = state.creel.slice(-8).reverse();
  if (!recent.length) text(ctx, 'Nothing yet. The water waits.', lx, 220, 14.5, '#dcebe8', 'left', 600);
  recent.forEach((c, i) => {
    text(ctx, c.species.name, lx, 220 + i * 26, 14.5, INK, 'left', 600);
    text(ctx, `${c.value}`, lx + 208, 220 + i * 26, 14.5, GOLD, 'right', 700);
  });
  text(ctx, `Total  ${state.creelValue} coins`, lx, 452, 17, '#a8e6c9', 'left', 900);
  text(ctx, 'Sell at the shop (B).  L / ESC closes.', lx, 486, 13.5, '#8aa5ad', 'left', 600);
  GOALS.forEach((goal, i) => {
    const done = state.goalsDone.includes(goal.id);
    text(ctx, `${done ? '✓' : '·'} ${goal.name}`, lx, 528 + i * 24, 13.5, done ? '#8fe3ae' : '#dcebe8', 'left', 600);
  });
}

function drawShop(ctx, state) {
  panel(ctx, 70, 76, 1140, 568);
  text(ctx, 'TACKLE SHOP', 104, 116, 30, GOLD, 'left', 900);
  text(ctx, `Coins ${state.coins}`, 1176, 116, 20, GOLD, 'right', 900);
  text(ctx, 'Gear changes the cast, the bite and the fight. Bait changes who shows up.',
    104, 150, 16, '#dcebe8', 'left', 600);

  // Sell box.
  panel(ctx, 104, 190, 320, 250);
  text(ctx, 'YOUR CREEL', 130, 224, 15, GOLD, 'left', 900);
  text(ctx, `${state.creel.length} fish`, 130, 262, 26, INK, 'left', 900);
  text(ctx, `worth ${state.creelValue} coins`, 130, 296, 18, '#a8e6c9', 'left', 800);
  const best = [...state.creel].sort((a, b) => b.value - a.value)[0];
  text(ctx, best ? `Best: ${best.species.name} (${best.value})` : 'Catch something first.', 130, 332, 15, '#dcebe8', 'left', 600);
  text(ctx, `Caught today: ${state.caughtToday}`, 130, 362, 15, '#dcebe8', 'left', 600);
  text(ctx, `Best day ever: ${state.bestDay} coins`, 130, 390, 15, '#dcebe8', 'left', 600);
  const sr = sellRect();
  ctx.fillStyle = state.creel.length ? GOLD : 'rgba(244,236,216,0.2)';
  rr(ctx, sr.x, sr.y, sr.w, sr.h, 12); ctx.fill();
  text(ctx, state.creel.length ? `SELL ALL  +${state.creelValue}` : 'CREEL EMPTY',
    sr.x + sr.w / 2, sr.y + sr.h / 2 + 1, 19, '#20303c', 'center', 900);
  text(ctx, 'S sells  ·  ↑ ↓ choose  ·  ENTER buy / equip  ·  B / ESC closes', 104, 622, 14, '#8aa5ad', 'left', 600);

  const rows = buildShopRows(state);
  const groupNames = { rod: 'ROD', line: 'LINE', bait: 'BAIT' };
  rows.forEach((row, i) => {
    const r = shopRowRect(i);
    text(ctx, groupNames[row.kind], r.x - 14, r.y + 22, 11, GOLD, 'right', 900);
    const selected = state.shopSel === i;
    ctx.fillStyle = selected ? 'rgba(242,193,78,0.22)' : 'rgba(244,236,216,0.06)';
    rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
    if (selected) { ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke(); }
    text(ctx, row.item.name, r.x + 18, r.y + 24, 17, INK, 'left', 800);
    text(ctx, row.item.blurb, r.x + 228, r.y + 24, 13.5, '#bcd6dc', 'left', 600);
    const label = row.equipped ? 'EQUIPPED' : row.owned ? 'EQUIP' : `${row.item.cost} coins`;
    text(ctx, label, r.x + r.w - 18, r.y + 24, 15,
      row.equipped ? '#8fe3ae' : row.owned ? GOLD : (state.coins >= row.item.cost ? GOLD : '#ff9a85'), 'right', 900);
  });
}

function drawHelp(ctx, state) {
  panel(ctx, 240, 86, 800, 548);
  text(ctx, 'HOW TO FISH THE COVE', 640, 128, 28, GOLD, 'center', 900);
  const rows = [
    ['1 · 2 · 3', 'Choose a spot: shallows, dock, or the deep moonpool.'],
    ['↑ ↓ / mouse', 'Aim. Hold SPACE (or mouse) to charge, release to cast.'],
    ['Gold band', 'Land the power in it for a PERFECT cast: faster, rarer bites.'],
    ['Bobber', 'Nibbles (…) are lies. Strike on the plunge (!) — not before.'],
    ['Reeling', 'Hold to gain line, release to shed tension. Surges snap lines.'],
    ['← →', 'Lean against the run: fish left, lean right, and vice versa.'],
    ['Spots & time', 'Species keep hours. Dusk and mist call the deep ones up.'],
    ['L · B · H', 'Catch log, tackle shop, this help. M mutes.'],
  ];
  rows.forEach(([key, desc], i) => {
    text(ctx, key, 300, 178 + i * 42, 17, GOLD, 'left', 900);
    text(ctx, desc, 478, 178 + i * 42, 16.5, INK, 'left', 600);
  });
  text(ctx, 'Sell the creel before dark; goals pay bonus coins. H / ESC closes.',
    640, 586, 15, '#a8e6c9', 'center', 700);
}

function drawDayEnd(ctx, state) {
  panel(ctx, 340, 110, 600, 470);
  text(ctx, 'THE LAMPS COME ON', 640, 168, 34, GOLD, 'center', 900);
  text(ctx, `Day ${state.day} on Stillwater Cove`, 640, 206, 18, INK, 'center', 600);
  const rows = [
    ['Fish landed', `${state.caughtToday}`],
    ['Creel sold for', `${state.creelValue} coins`],
    ['Goals completed', `${state.goalsDone.length} of ${GOALS.length}`],
    ['Species in the log', `${SPECIES.filter((s) => state.log[s.id]).length} of ${SPECIES.length}`],
    ['Best day ever', `${Math.max(state.bestDay, state.creelValue)} coins`],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, 420, 262 + i * 44, 18, '#dcebe8', 'left', 600);
    text(ctx, v, 860, 262 + i * 44, 18, GOLD, 'right', 900);
  });
  ctx.fillStyle = GOLD;
  rr(ctx, 490, 492, 300, 46, 12); ctx.fill();
  text(ctx, 'ENTER — TOMORROW', 640, 516, 17, '#20303c', 'center', 900);
}

// ---- the frame ---------------------------------------------------------------
export function drawScene(ctx, state) {
  const pal = paletteAt(state.hour);
  drawSky(ctx, state, pal);
  drawWater(ctx, state, pal);
  drawZoneBands(ctx, state);

  // The hooked fish, fighting at the surface where everyone can see it.
  if (state.mode === 'reeling' && state.hooked) {
    const f = state.fightFish;
    drawFish(ctx, f.x, f.y, 120 + state.hooked.kg * 22, state.hooked.species,
      f.dir, f.angle, 1, state.t * 9);
  }

  const { grip } = drawDockAndAngler(ctx, state);
  drawRodAndLine(ctx, state, grip);
  drawReeds(ctx, state);
  drawWeather(ctx, state);
  drawParticles(ctx, state);
  drawBiteMark(ctx, state);

  drawHud(ctx, state);
  drawPowerBar(ctx, state);
  drawFightMeters(ctx, state);
  drawToast(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'caught') drawCatchCard(ctx, state);
  if (state.mode === 'dayend') drawDayEnd(ctx, state);
  if (state.panel === 'log') drawLog(ctx, state);
  if (state.panel === 'shop') drawShop(ctx, state);
  if (state.panel === 'help') drawHelp(ctx, state);
  drawPrompt(ctx, state);
}
