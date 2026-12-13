// The living part of the cove: a seeded random stream, which fish answers a cast, and the
// ambient swimmers that drift under the surface whether or not anyone is fishing.
import { SPECIES, RARITY_WEIGHT } from './species.js';

// Mulberry32: tiny, fast, and — given the same seed — the same cove every time, which is what
// makes the screenshot scenes and any replay reproducible.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickWeighted(rng, entries) {
  let total = 0;
  for (const e of entries) total += e.weight;
  if (total <= 0) return entries[0].value;
  let roll = rng() * total;
  for (const e of entries) {
    roll -= e.weight;
    if (roll <= 0) return e.value;
  }
  return entries[entries.length - 1].value;
}

// Which fish is down there? Appetite is spot × time-of-day × rarity, bent by the depth the cast
// landed in, the bait, the weather, and whether the cast was perfect.
export function chooseFish(rng, { spot, phase, zone, bait, weather, perfect }) {
  const entries = SPECIES.map((s) => {
    let w = RARITY_WEIGHT[s.rarity] * (s.spots[spot.id] || 0) * (s.times[phase.id] || 0);
    if (w <= 0) return { value: s, weight: 0 };
    if (s.depth === zone) w *= 2.6;
    else if (zone === 'mid' || s.depth === 'mid') w *= 0.8;
    else w *= 0.22;
    if (s.rarity >= 3) w *= bait.rare * weather.rare * (perfect ? 1.8 : 1);
    if (bait.id === 'glow' && s.depth === 'deep') w *= 1.7;
    if (weather.id === 'rain' && s.id === 'eel') w *= 3.2;
    if (weather.id === 'mist' && s.rarity >= 4) w *= 1.6;
    return { value: s, weight: w };
  }).filter((e) => e.weight > 0);
  const species = pickWeighted(rng, entries.length ? entries : [{ value: SPECIES[0], weight: 1 }]);
  // Size skews small; a perfect cast and glow bait coax the bigger ones up.
  const skew = Math.pow(rng(), perfect ? 0.75 : 1.35);
  const kg = species.minKg + (species.maxKg - species.minKg) * skew;
  const cm = Math.round(14 + Math.cbrt(kg) * 26 + rng() * 4);
  const value = Math.max(4, Math.round(species.price * kg * (0.85 + rng() * 0.4)));
  return { species, kg, cm, value };
}

// Seconds until the real bite, after a few dishonest nibbles. Spot, bait, weather and a
// perfect cast all shorten the wait; Moonpool makes you earn it.
export function bitePlan(rng, { spot, bait, weather, perfect }) {
  const base = (3.4 + rng() * 4.6) / (spot.biteSpeed * bait.bite * weather.bite * (perfect ? 1.5 : 1));
  const nibbles = [];
  const count = Math.floor(rng() * 3);
  for (let i = 0; i < count; i++) nibbles.push(base * (0.3 + rng() * 0.55));
  nibbles.sort((a, b) => a - b);
  return { biteAt: Math.max(1.6, base), nibbles };
}

// Ambient fish: silhouettes cruising the cove. Pure decoration, but they telegraph where the
// water is alive, and one of them becomes the shadow that circles your bobber.
export function makeSwimmers(rng, count) {
  const swimmers = [];
  for (let i = 0; i < count; i++) {
    swimmers.push({
      x: 340 + rng() * 880,
      y: 400 + rng() * 250,
      dir: rng() < 0.5 ? -1 : 1,
      speed: 14 + rng() * 30,
      size: 26 + rng() * 54,
      species: SPECIES[Math.floor(rng() * 8)],
      phase: rng() * Math.PI * 2,
      depth: 0.35 + rng() * 0.65,
    });
  }
  return swimmers;
}

export function stepSwimmers(swimmers, dt, t, lure) {
  for (const f of swimmers) {
    f.phase += dt * (2.2 + f.speed * 0.03);
    if (lure && f.curious) {
      const dx = lure.x - f.x;
      const dy = (lure.y + 46) - f.y;
      const d = Math.hypot(dx, dy) || 1;
      const want = 74 + Math.sin(t * 1.7 + f.phase) * 26;
      const pull = (d - want) * 0.55;
      f.x += (dx / d) * pull * dt;
      f.y += (dy / d) * pull * dt;
      f.dir = dx >= 0 ? 1 : -1;
    } else {
      f.x += f.dir * f.speed * dt;
      f.y += Math.sin(f.phase) * 7 * dt;
      if (f.x < 330) f.dir = 1;
      if (f.x > 1245) f.dir = -1;
      f.y = Math.max(385, Math.min(665, f.y));
    }
  }
}

export function makeParticles() {
  return [];
}

export function burst(particles, x, y, n, color, speed, life, gravity) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.55,
      life: life * (0.5 + Math.random() * 0.8), age: 0, color,
      size: 1.6 + Math.random() * 3.2, gravity,
    });
  }
}

export function stepParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age >= p.life) { particles.splice(i, 1); continue; }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}
