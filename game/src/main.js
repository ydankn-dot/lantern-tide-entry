// Lantern Tide — game flow and input. The loop is a small state machine:
// aim → charging → casting → waiting → bite → reeling → caught, with the log, shop and
// help as panels over the top, and a day that runs 06:00 to 20:00 whether you fish well or not.
import { SPOTS, WEATHERS, RODS, LINES, BAITS, GOALS, phaseAt, speciesById } from './species.js';
import { makeRng, chooseFish, bitePlan, makeSwimmers, stepSwimmers, burst, stepParticles } from './world.js';
import { drawScene, spotRect, topButtonRect, shopRowRect, sellRect, buildShopRows } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 20261213);
const rng = makeRng(seed);

const state = {
  t: 0,
  day: 1,
  hour: 6.4,
  phase: phaseAt(6.4),
  weather: WEATHERS[1],
  spot: SPOTS[1],
  mode: 'title',
  panel: 'none',
  aim: 0,
  power: 0,
  castT: 0,
  bobber: { x: 790, y: 486 },
  bobberDip: 0,
  nibbleFlash: 0,
  zone: 'mid',
  perfect: false,
  hooked: null,
  lastCatch: null,
  fight: { progress: 0, tension: 0, cap: 100, dir: 1, surge: 0, telegraph: 0, nextSurge: 3, dirTimer: 2 },
  fightFish: { x: 820, y: 460, dir: -1, angle: 0 },
  coins: 40,
  creel: [],
  creelValue: 0,
  caughtToday: 0,
  rareToday: 0,
  perfectToday: 0,
  maxCreelToday: 0,
  log: {},
  goalsDone: [],
  goalProgress: {},
  ownedRods: ['bamboo'],
  ownedLines: ['cotton'],
  ownedBaits: ['worm'],
  rodId: 'bamboo',
  lineId: 'cotton',
  baitId: 'worm',
  shopSel: 0,
  bestDay: 0,
  toast: null,
  swimmers: makeSwimmers(rng, 9),
  particles: [],
  ripples: [],
  casts: 0,
};

let waitTimer = 0;
let bitePlanNow = null;
let nibbleIndex = 0;
let biteTimer = 0;
let holding = false;
let lean = 0;
let reelTickTimer = 0;
let castFrom = { x: 470, y: 230 };
let castTo = { x: 790, y: 486 };

const rod = () => RODS.find((r) => r.id === state.rodId) || RODS[0];
const line = () => LINES.find((l) => l.id === state.lineId) || LINES[0];
const bait = () => BAITS.find((b) => b.id === state.baitId) || BAITS[0];

function announce(msg) {
  statusEl.textContent = msg;
}

function toast(text, sub = '', seconds = 2.6) {
  state.toast = { text, sub, until: state.t + seconds };
  announce(sub ? `${text}. ${sub}` : text);
}

function ripple(x, y, big = false) {
  state.ripples.push({ x, y, r: big ? 16 : 8, alpha: 0.75, speed: big ? 95 : 55 });
}

function save() {
  if (shot) return;
  try {
    localStorage.setItem('lantern-tide-v1', JSON.stringify({
      coins: state.coins, log: state.log, bestDay: state.bestDay,
      ownedRods: state.ownedRods, ownedLines: state.ownedLines, ownedBaits: state.ownedBaits,
      rodId: state.rodId, lineId: state.lineId, baitId: state.baitId,
    }));
  } catch { /* private mode: the cove forgets, the game goes on */ }
}

function load() {
  if (shot) return;
  try {
    const raw = localStorage.getItem('lantern-tide-v1');
    if (!raw) return;
    const data = JSON.parse(raw);
    Object.assign(state, {
      coins: data.coins ?? state.coins,
      log: data.log || {},
      bestDay: data.bestDay || 0,
      ownedRods: data.ownedRods || state.ownedRods,
      ownedLines: data.ownedLines || state.ownedLines,
      ownedBaits: data.ownedBaits || state.ownedBaits,
      rodId: data.rodId || state.rodId,
      lineId: data.lineId || state.lineId,
      baitId: data.baitId || state.baitId,
    });
  } catch { /* a corrupt save is just a fresh morning */ }
}

function refreshDerived() {
  state.phase = phaseAt(state.hour);
  state.creelValue = state.creel.reduce((sum, c) => sum + c.value, 0);
  state.maxCreelToday = Math.max(state.maxCreelToday, state.creelValue);
  state.goalProgress = {
    six: state.caughtToday,
    rare: state.rareToday,
    worth: state.maxCreelToday,
    perfect: state.perfectToday,
  };
}

function checkGoals() {
  refreshDerived();
  for (const goal of GOALS) {
    if (!state.goalsDone.includes(goal.id) && (state.goalProgress[goal.id] || 0) >= goal.target) {
      state.goalsDone.push(goal.id);
      state.coins += goal.reward;
      sfx.goal();
      toast('GOAL COMPLETE', `${goal.name} — +${goal.reward} coins`, 3.2);
      save();
    }
  }
}

function advanceClock(hours) {
  state.hour = Math.min(20, state.hour + hours);
  refreshDerived();
}

function toAim() {
  state.hooked = null;
  state.power = 0;
  holding = false;
  for (const f of state.swimmers) f.curious = false;
  if (state.hour >= 20) {
    state.mode = 'dayend';
    announce('The lamps come on. The day is done.');
  } else {
    state.mode = 'aim';
  }
}

function startCharge() {
  if (state.mode !== 'aim' || state.panel !== 'none') return;
  state.mode = 'charging';
  state.power = 0;
  holding = true;
}

function releaseCast() {
  if (state.mode !== 'charging') return;
  holding = false;
  const [s0, s1] = state.spot.sweet;
  const shift = state.weather.wind * 4;
  state.perfect = state.power >= s0 + shift && state.power <= s1 + shift;
  if (state.perfect) state.perfectToday += 1;
  const x = 380 + state.power * 7.4;
  state.zone = x < 655 ? 'shallow' : x < 925 ? 'mid' : 'deep';
  castFrom = { x: 492, y: 208 };
  castTo = { x, y: state.zone === 'shallow' ? 458 : state.zone === 'mid' ? 488 : 518 };
  state.castT = 0;
  state.mode = 'casting';
  state.casts += 1;
  advanceClock(0.36);
  sfx.cast();
  checkGoals();
}

function landCast() {
  state.bobber = { ...castTo };
  state.mode = 'waiting';
  waitTimer = 0;
  nibbleIndex = 0;
  state.hooked = chooseFish(rng, {
    spot: state.spot, phase: state.phase, zone: state.zone,
    bait: bait(), weather: state.weather, perfect: state.perfect,
  });
  bitePlanNow = bitePlan(rng, {
    spot: state.spot, bait: bait(), weather: state.weather, perfect: state.perfect,
  });
  // One ambient swimmer becomes the shadow circling the bobber.
  let nearest = null;
  let best = Infinity;
  for (const f of state.swimmers) {
    const d = Math.hypot(f.x - castTo.x, f.y - castTo.y);
    if (d < best) { best = d; nearest = f; }
  }
  if (nearest) {
    nearest.curious = true;
    nearest.species = state.hooked.species;
    nearest.size = 54 + state.hooked.kg * 16;
  }
  ripple(castTo.x, castTo.y, true);
  burst(state.particles, castTo.x, castTo.y, 16, '#dff6f2', 90, 0.55, 340);
  sfx.plop();
  if (state.perfect) toast('PERFECT CAST', 'Right in the gold band. Something noticed.', 2.2);
  if (state.casts % 3 === 0) {
    state.weather = WEATHERS[Math.floor(rng() * WEATHERS.length)];
  }
}

function strike() {
  if (state.mode === 'waiting') {
    // Too soon: most fish bolt, a few just sulk and make you wait longer.
    if (rng() < 0.58) {
      toast('TOO SOON', 'It felt the line and left. Wait for the plunge.');
      sfx.escape();
      advanceClock(0.08);
      toAim();
    } else {
      toast('IT FLINCHED', 'Still down there… barely. Patience.');
      bitePlanNow.biteAt += 1.4;
      state.bobberDip = 6;
    }
    return;
  }
  if (state.mode !== 'bite') return;
  state.mode = 'reeling';
  state.fight = {
    progress: 16, tension: 36, cap: line().cap,
    dir: rng() < 0.5 ? -1 : 1, surge: 0, telegraph: 0,
    nextSurge: 2 + rng() * 1.6, dirTimer: 1.8 + rng(),
  };
  state.fightFish = { x: state.bobber.x, y: state.bobber.y - 6, dir: -1, angle: 0 };
  burst(state.particles, state.bobber.x, state.bobber.y, 26, '#eafaf6', 150, 0.7, 380);
  ripple(state.bobber.x, state.bobber.y, true);
  sfx.hook();
  sfx.splash();
  announce(`Hooked a ${state.hooked.species.name}. Reel against its runs.`);
}

function landFish() {
  const c = state.hooked;
  const entry = state.log[c.species.id];
  const isNew = !entry;
  const isRecord = !!entry && c.kg > entry.bestKg;
  state.log[c.species.id] = {
    count: (entry?.count || 0) + 1,
    bestKg: Math.max(entry?.bestKg || 0, c.kg),
  };
  state.creel.push(c);
  state.caughtToday += 1;
  if (c.species.rarity >= 3) state.rareToday += 1;
  state.lastCatch = { ...c, isNew, isRecord };
  state.mode = 'caught';
  holding = false;
  for (const f of state.swimmers) f.curious = false;
  burst(state.particles, 430, 420, 34, '#ffe9a3', 170, 0.9, 300);
  sfx.caught(c.species.rarity);
  advanceClock(0.16);
  refreshDerived();
  checkGoals();
  save();
  announce(`Caught a ${c.species.name}, ${c.kg.toFixed(2)} kilograms, worth ${c.value} coins.`);
}

function loseFish(kind) {
  if (kind === 'snap') {
    toast('THE LINE SNAPPED', 'Ease off through the surge — or buy a stronger line.');
    sfx.snap();
  } else {
    toast('IT SHOOK FREE', 'Too much slack for too long. Keep gentle pressure on.');
    sfx.escape();
  }
  advanceClock(0.1);
  toAim();
}

function sellCreel() {
  if (!state.creel.length) { sfx.denied(); return; }
  const total = state.creelValue;
  state.coins += total;
  state.bestDay = Math.max(state.bestDay, total);
  state.creel = [];
  refreshDerived();
  sfx.coin();
  toast('CREEL SOLD', `+${total} coins. The shopkeeper nods, impressed.`);
  save();
}

function buyOrEquip(row) {
  const ownedList = row.kind === 'rod' ? state.ownedRods : row.kind === 'line' ? state.ownedLines : state.ownedBaits;
  if (!row.owned) {
    if (state.coins < row.item.cost) {
      sfx.denied();
      toast('NOT ENOUGH COINS', `The ${row.item.name} costs ${row.item.cost}. Sell a creel first.`);
      return;
    }
    state.coins -= row.item.cost;
    ownedList.push(row.item.id);
    sfx.buy();
    toast('BOUGHT', `${row.item.name} — equipped and ready.`);
  } else {
    sfx.buy();
  }
  if (row.kind === 'rod') state.rodId = row.item.id;
  if (row.kind === 'line') state.lineId = row.item.id;
  if (row.kind === 'bait') state.baitId = row.item.id;
  save();
}

function nextDay() {
  if (state.creel.length) {
    state.coins += state.creelValue;
    state.bestDay = Math.max(state.bestDay, state.creelValue);
  }
  state.day += 1;
  state.hour = 6.2;
  state.creel = [];
  state.caughtToday = 0;
  state.rareToday = 0;
  state.perfectToday = 0;
  state.maxCreelToday = 0;
  state.goalsDone = [];
  state.weather = WEATHERS[Math.floor(rng() * WEATHERS.length)];
  state.mode = 'aim';
  refreshDerived();
  save();
  toast(`DAY ${state.day}`, 'Dawn on Stillwater Cove. The fish are already gossiping.');
}

// ---- per-mode updates ---------------------------------------------------------
function updateWaiting(dt) {
  waitTimer += dt;
  state.bobberDip *= Math.pow(0.02, dt);
  // The bobber breathes small rings into the cove while something decides.
  if (rng() < dt * 0.55) ripple(state.bobber.x, state.bobber.y);
  if (bitePlanNow && nibbleIndex < bitePlanNow.nibbles.length && waitTimer >= bitePlanNow.nibbles[nibbleIndex]) {
    nibbleIndex += 1;
    state.bobberDip = 7;
    state.nibbleFlash = 0.7;
    ripple(state.bobber.x, state.bobber.y);
    sfx.nibble();
  }
  if (bitePlanNow && waitTimer >= bitePlanNow.biteAt) {
    state.mode = 'bite';
    biteTimer = rod().hookWindow;
    state.bobberDip = 20;
    ripple(state.bobber.x, state.bobber.y, true);
    burst(state.particles, state.bobber.x, state.bobber.y, 14, '#eafaf6', 110, 0.5, 360);
    sfx.bite();
    announce('A bite! Strike now.');
  }
}

function updateReeling(dt) {
  const f = state.fight;
  const strength = state.hooked.species.strength * (0.75 + state.hooked.kg / state.hooked.species.maxKg * 0.55);

  f.dirTimer -= dt;
  if (f.dirTimer <= 0) {
    f.dir = rng() < 0.5 ? -1 : 1;
    f.dirTimer = 1.5 + rng() * 1.5;
  }
  if (f.telegraph > 0) {
    f.telegraph -= dt;
    if (f.telegraph <= 0) { f.surge = 0.95 + rng() * 0.45; sfx.surge(); }
  } else if (f.surge > 0) {
    f.surge -= dt;
  } else {
    f.nextSurge -= dt;
    if (f.nextSurge <= 0) {
      f.telegraph = 0.75;
      f.nextSurge = Math.max(1.7, 3.6 - strength * 0.32) + rng() * 1.2;
    }
  }

  const leaningRight = lean !== 0 && lean === -f.dir;
  const leaningWrong = lean !== 0 && lean === f.dir;
  if (holding) {
    const gain = Math.max(2.2, 15 - strength * 1.7) * (leaningRight ? 1.45 : 1) * (f.surge > 0 ? 0.35 : 1);
    f.progress += gain * dt;
    f.tension += (13 + strength * 4.6 + (f.surge > 0 ? 30 : 0) + (leaningWrong ? 9 : 0)) * rod().calm * dt;
    if (leaningRight) f.tension -= 7 * dt;
    reelTickTimer -= dt;
    if (reelTickTimer <= 0) { sfx.reelTick(); reelTickTimer = 0.09; }
  } else {
    f.tension -= 34 * dt;
    f.progress -= (1.6 + strength * 0.9 + (f.surge > 0 ? 3.4 : 0)) * dt;
  }
  f.tension = Math.max(0, f.tension);
  f.progress = Math.max(0, f.progress);

  // The fish is dragged dock-ward as progress rises, thrashing at the surface.
  const startX = state.bobber.x;
  const leap = Math.max(0, Math.sin(state.t * 2.6)) * (f.surge > 0 ? 58 : 30) * (0.4 + f.tension / 130);
  state.fightFish.x = startX + (452 - startX) * (f.progress / 100) + Math.sin(state.t * 3.1) * 16 + f.dir * 22;
  state.fightFish.y = 472 - leap;
  state.fightFish.dir = f.dir < 0 ? -1 : 1;
  state.fightFish.angle = Math.sin(state.t * 5.2) * 0.34 * (f.surge > 0 ? 1.6 : 1);
  if (rng() < dt * 6) ripple(state.fightFish.x, 482);

  if (f.tension >= f.cap) loseFish('snap');
  else if (f.progress >= 100) landFish();
  else if (f.progress <= 0 && state.t > 1) loseFish('escape');
}

function update(dt) {
  state.t += dt;
  state.nibbleFlash = Math.max(0, state.nibbleFlash - dt);
  stepSwimmers(state.swimmers, dt, state.t,
    ['waiting', 'bite'].includes(state.mode) ? state.bobber : null);
  stepParticles(state.particles, dt);
  for (let i = state.ripples.length - 1; i >= 0; i--) {
    const r = state.ripples[i];
    r.r += r.speed * dt;
    r.alpha -= dt * 0.55;
    if (r.alpha <= 0) state.ripples.splice(i, 1);
  }
  if (state.panel !== 'none') return;

  if (state.mode === 'charging') {
    state.power = Math.min(100, state.power + dt * 78);
  } else if (state.mode === 'casting') {
    state.castT += dt / 0.78;
    const k = Math.min(1, state.castT);
    state.bobber.x = castFrom.x + (castTo.x - castFrom.x) * k;
    state.bobber.y = castFrom.y + (castTo.y - castFrom.y) * k - Math.sin(k * Math.PI) * 150;
    if (state.castT >= 1) landCast();
  } else if (state.mode === 'waiting') {
    updateWaiting(dt);
  } else if (state.mode === 'bite') {
    biteTimer -= dt;
    state.bobberDip = 20 + Math.sin(state.t * 16) * 4;
    if (biteTimer <= 0) {
      toast('IT GOT AWAY', 'A heartbeat late. The plunge is the moment.');
      sfx.escape();
      advanceClock(0.08);
      toAim();
    }
  } else if (state.mode === 'reeling') {
    updateReeling(dt);
  }
}

// ---- input --------------------------------------------------------------------
function primaryPress() {
  if (state.panel !== 'none') return;
  if (state.mode === 'title') { state.mode = 'aim'; toast('DAY 1', 'Dawn bites are honest. Pick a spot and cast.'); return; }
  if (state.mode === 'dayend') { nextDay(); return; }
  if (state.mode === 'caught') { toAim(); return; }
  if (state.mode === 'aim') startCharge();
  else if (state.mode === 'waiting' || state.mode === 'bite') strike();
  else if (state.mode === 'reeling') holding = true;
}

function primaryRelease() {
  if (state.mode === 'charging') releaseCast();
  if (state.mode === 'reeling') holding = false;
}

function togglePanel(name) {
  if (!['aim', 'title', 'caught', 'dayend'].includes(state.mode) && state.panel === 'none') return;
  state.panel = state.panel === name ? 'none' : name;
}

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const key = e.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) e.preventDefault();

  if (key === 'm') { setMuted(!isMuted()); toast(isMuted() ? 'SOUND OFF' : 'SOUND ON'); return; }
  if (key === 'escape') { state.panel = 'none'; return; }
  if (key === 'l') { togglePanel('log'); return; }
  if (key === 'b') { togglePanel('shop'); return; }
  if (key === 'h') { togglePanel('help'); return; }

  if (state.panel === 'shop') {
    const rows = buildShopRows(state);
    if (key === 'arrowdown') state.shopSel = Math.min(rows.length - 1, state.shopSel + 1);
    else if (key === 'arrowup') state.shopSel = Math.max(0, state.shopSel - 1);
    else if (key === 'enter' || key === ' ') buyOrEquip(rows[state.shopSel]);
    else if (key === 's') sellCreel();
    return;
  }
  if (state.panel !== 'none') return;

  if (['1', '2', '3'].includes(key) && ['aim', 'title'].includes(state.mode)) {
    state.spot = SPOTS[Number(key) - 1];
    announce(`${state.spot.name}. ${state.spot.blurb}`);
    return;
  }
  if (key === 'arrowup') state.aim = Math.max(-1, state.aim - 0.18);
  if (key === 'arrowdown') state.aim = Math.min(1, state.aim + 0.18);
  if (key === 'arrowleft') lean = -1;
  if (key === 'arrowright') lean = 1;
  if (key === ' ' || key === 'enter') primaryPress();
});

window.addEventListener('keyup', (e) => {
  const key = e.key.toLowerCase();
  if (key === 'arrowleft' && lean === -1) lean = 0;
  if (key === 'arrowright' && lean === 1) lean = 0;
  if (key === ' ') primaryRelease();
});

function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * 1280,
    y: ((e.clientY - rect.top) / rect.height) * 720,
  };
}

function hit(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

canvas.addEventListener('pointerdown', (e) => {
  const p = canvasPoint(e);
  const panels = ['log', 'shop', 'help'];
  for (let i = 0; i < 3; i++) {
    if (hit(p, topButtonRect(i))) { togglePanel(panels[i]); return; }
  }
  if (state.panel === 'shop') {
    if (hit(p, sellRect())) { sellCreel(); return; }
    const rows = buildShopRows(state);
    for (let i = 0; i < rows.length; i++) {
      if (hit(p, shopRowRect(i))) { state.shopSel = i; buyOrEquip(rows[i]); return; }
    }
    return;
  }
  if (state.panel !== 'none') return;
  if (['aim', 'title'].includes(state.mode)) {
    for (let i = 0; i < SPOTS.length; i++) {
      if (hit(p, spotRect(i))) { state.spot = SPOTS[i]; return; }
    }
  }
  primaryPress();
});

canvas.addEventListener('pointerup', () => primaryRelease());
canvas.addEventListener('pointermove', (e) => {
  const p = canvasPoint(e);
  if (state.mode === 'aim' || state.mode === 'charging') {
    state.aim = Math.max(-1, Math.min(1, (p.y - 360) / 300));
  }
});

// ---- staged screenshot scenes ---------------------------------------------------
// ?shot=cover|catch|shop|cast&seed=N freezes a real game state mid-story, so the screenshots
// are honest renders of the game's own code at its most complete moments.
function stageShot(name) {
  state.t = 12.34;
  const sample = (id, kg, value) => ({ species: speciesById(id), kg, cm: Math.round(20 + Math.cbrt(kg) * 24), value });
  state.creel = [sample('perch', 1.1, 62), sample('trout', 1.8, 188), sample('bream', 1.4, 74),
    sample('dace', 0.5, 19), sample('pike', 2.6, 241), sample('carp', 2.2, 104), sample('perch', 0.9, 48)];
  state.caughtToday = 7;
  state.rareToday = 2;
  state.perfectToday = 1;
  state.coins = 214;
  state.bestDay = 640;
  for (const c of state.creel) {
    const e = state.log[c.species.id] || { count: 0, bestKg: 0 };
    e.count += 1; e.bestKg = Math.max(e.bestKg, c.kg);
    state.log[c.species.id] = e;
  }
  state.log.minnow = { count: 3, bestKg: 0.24 };
  state.log.eel = { count: 1, bestKg: 1.9 };
  state.goalsDone = ['rare', 'six', 'worth'];
  refreshDerived();

  if (name === 'cover') {
    state.hour = 17.55;
    state.weather = WEATHERS[1];
    state.spot = SPOTS[1];
    state.mode = 'reeling';
    state.hooked = sample('koi', 3.24, 486);
    state.bobber = { x: 905, y: 488 };
    state.fight = { progress: 62, tension: 74, cap: 114, dir: -1, surge: 0.8, telegraph: 0, nextSurge: 3, dirTimer: 2 };
    state.fightFish = { x: 848, y: 402, dir: -1, angle: -0.42 };
    state.ownedLines = ['cotton', 'braided'];
    state.lineId = 'braided';
    ripple(848, 486, true);
    ripple(760, 500);
    burst(state.particles, 848, 452, 30, '#eafaf6', 150, 0.8, 380);
    for (const p of state.particles) p.age = 0.18;
  } else if (name === 'catch') {
    state.hour = 18.85;
    state.weather = WEATHERS[3];
    state.spot = SPOTS[2];
    state.mode = 'caught';
    state.bobber = { x: 700, y: 492 };
    const c = sample('ancient', 5.6, 1720);
    state.lastCatch = { ...c, isNew: true, isRecord: false };
    state.creel.push(c);
    state.caughtToday = 8;
    state.log.ancient = { count: 1, bestKg: 5.6 };
    state.coins = 326;
    refreshDerived();
  } else if (name === 'shop') {
    state.hour = 16.4;
    state.mode = 'aim';
    state.panel = 'shop';
    state.shopSel = 4;
    state.ownedRods = ['bamboo', 'willow'];
    state.rodId = 'willow';
    state.ownedLines = ['cotton', 'braided'];
    state.lineId = 'braided';
    state.ownedBaits = ['worm', 'shrimp'];
    state.baitId = 'shrimp';
    state.coins = 388;
  } else if (name === 'cast') {
    state.hour = 7.15;
    state.weather = WEATHERS[0];
    state.spot = SPOTS[1];
    state.mode = 'charging';
    state.power = 64;
    state.aim = -0.25;
    state.caughtToday = 3;
    state.goalsDone = ['rare'];
    state.maxCreelToday = 324;
    state.creel = state.creel.slice(0, 3);
    state.coins = 96;
    refreshDerived();
  }
  refreshDerived();
}

load();
if (shot) stageShot(shot);
refreshDerived();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
