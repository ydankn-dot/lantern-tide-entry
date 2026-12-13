// The cove's catalogue: twelve original species, three fishing spots, and the tackle shop's stock.
// Every number the rest of the game reasons about — where a fish lives, when it feeds, how hard
// it fights, what it is worth — is declared here so the rules stay readable in one place.

export const SPOTS = [
  {
    id: 'reed', name: 'Reed Shallows', key: '1',
    blurb: 'Warm, weedy, forgiving. Small fish, fast bites.',
    sweet: [34, 52], biteSpeed: 1.25, depthBias: 'shallow',
  },
  {
    id: 'dock', name: 'Lantern Dock', key: '2',
    blurb: 'Deep water under the lamps. The day’s steady money.',
    sweet: [55, 72], biteSpeed: 1.0, depthBias: 'mid',
  },
  {
    id: 'moon', name: 'Moonpool Rocks', key: '3',
    blurb: 'Cold, dark, patient. Rare fish and hard fights.',
    sweet: [74, 90], biteSpeed: 0.72, depthBias: 'deep',
  },
];

export const PHASES = [
  { id: 'dawn', name: 'Dawn', from: 6, to: 8.5 },
  { id: 'morning', name: 'Morning', from: 8.5, to: 12 },
  { id: 'noon', name: 'Midday', from: 12, to: 15.5 },
  { id: 'golden', name: 'Golden hour', from: 15.5, to: 18.5 },
  { id: 'dusk', name: 'Dusk', from: 18.5, to: 20.01 },
];

export const WEATHERS = [
  { id: 'calm', name: 'Calm', bite: 1.0, rare: 1.0, wind: 0 },
  { id: 'breeze', name: 'Breeze', bite: 1.15, rare: 1.0, wind: 1 },
  { id: 'rain', name: 'Soft rain', bite: 1.3, rare: 1.15, wind: -1 },
  { id: 'mist', name: 'Mist', bite: 0.85, rare: 1.45, wind: 0 },
];

// rarity 1..5 (Common, Uncommon, Rare, Epic, Legendary); spots/times are appetite weights,
// 0 meaning "never"; depth is where the cast must land to tempt it most.
export const SPECIES = [
  { id: 'minnow', name: 'Glass Minnow', rarity: 1, minKg: 0.08, maxKg: 0.3, price: 26,
    spots: { reed: 5, dock: 3, moon: 1 }, times: { dawn: 3, morning: 4, noon: 4, golden: 3, dusk: 2 },
    depth: 'shallow', strength: 0.6, colors: ['#bfe3ea', '#eefbfd', '#7fb6c4', '#ffffff'], pattern: 'plain',
    blurb: 'Nearly see-through, except for its opinion of your worm.' },
  { id: 'dace', name: 'Silver Dace', rarity: 1, minKg: 0.2, maxKg: 0.7, price: 34,
    spots: { reed: 4, dock: 4, moon: 2 }, times: { dawn: 3, morning: 5, noon: 3, golden: 4, dusk: 2 },
    depth: 'shallow', strength: 0.9, colors: ['#c9d6dd', '#f4f8f9', '#8fa5b0', '#dfe9ec'], pattern: 'stripe',
    blurb: 'A bright coin of a fish, always in a hurry.' },
  { id: 'perch', name: 'Ember Perch', rarity: 2, minKg: 0.4, maxKg: 1.4, price: 52,
    spots: { reed: 5, dock: 3, moon: 1 }, times: { dawn: 4, morning: 3, noon: 2, golden: 5, dusk: 3 },
    depth: 'mid', strength: 1.4, colors: ['#e07b39', '#f7c873', '#b84e22', '#7a2d12'], pattern: 'bars',
    blurb: 'Striped like a banked fire; fights above its weight.' },
  { id: 'bream', name: 'Velvet Bream', rarity: 2, minKg: 0.6, maxKg: 2.0, price: 48,
    spots: { reed: 3, dock: 5, moon: 2 }, times: { dawn: 2, morning: 4, noon: 4, golden: 3, dusk: 3 },
    depth: 'mid', strength: 1.2, colors: ['#7d6ba8', '#c9bde0', '#584a7d', '#e6ddf5'], pattern: 'scales',
    blurb: 'Deep-bodied and unhurried, until the hook sets.' },
  { id: 'carp', name: 'Moss Carp', rarity: 2, minKg: 1.0, maxKg: 3.6, price: 44,
    spots: { reed: 5, dock: 3, moon: 1 }, times: { dawn: 3, morning: 3, noon: 5, golden: 3, dusk: 2 },
    depth: 'shallow', strength: 1.9, colors: ['#6d8f4e', '#c4d69a', '#49632f', '#e8f0c8'], pattern: 'scales',
    blurb: 'Old, green, and strong as a slow river.' },
  { id: 'trout', name: 'Gilded Trout', rarity: 3, minKg: 0.7, maxKg: 2.4, price: 96,
    spots: { reed: 2, dock: 4, moon: 4 }, times: { dawn: 5, morning: 3, noon: 1, golden: 5, dusk: 3 },
    depth: 'mid', strength: 2.2, colors: ['#d9a441', '#f6dd9a', '#a8741f', '#8a4b16'], pattern: 'spots',
    blurb: 'It takes the light with it when it turns.' },
  { id: 'pike', name: 'Ribbon Pike', rarity: 3, minKg: 1.2, maxKg: 4.2, price: 88,
    spots: { reed: 3, dock: 4, moon: 3 }, times: { dawn: 4, morning: 4, noon: 2, golden: 3, dusk: 4 },
    depth: 'mid', strength: 2.6, colors: ['#3f7d6b', '#a8d3b8', '#26503f', '#e9f5c9'], pattern: 'spots',
    blurb: 'Long, patient, and suddenly very fast.' },
  { id: 'eel', name: 'Storm Eel', rarity: 3, minKg: 0.8, maxKg: 2.8, price: 104,
    spots: { reed: 1, dock: 4, moon: 5 }, times: { dawn: 2, morning: 1, noon: 1, golden: 3, dusk: 6 },
    depth: 'deep', strength: 2.4, colors: ['#3a4a6b', '#93a7c9', '#232f47', '#cfe0ff'], pattern: 'plain',
    blurb: 'It only rises when the sky is thinking about rain.' },
  { id: 'koi', name: 'Lantern Koi', rarity: 4, minKg: 1.5, maxKg: 4.5, price: 170,
    spots: { reed: 1, dock: 5, moon: 3 }, times: { dawn: 2, morning: 2, noon: 2, golden: 6, dusk: 5 },
    depth: 'mid', strength: 2.9, colors: ['#f2f0e6', '#ffffff', '#e4572e', '#f2a03d'], pattern: 'patches',
    blurb: 'White and ember, like the dock lamps made flesh.' },
  { id: 'catfish', name: 'Moon Catfish', rarity: 4, minKg: 2.5, maxKg: 7.5, price: 132,
    spots: { reed: 0, dock: 3, moon: 6 }, times: { dawn: 1, morning: 1, noon: 0, golden: 3, dusk: 7 },
    depth: 'deep', strength: 3.4, colors: ['#4b4365', '#9a8fc0', '#2e2947', '#e8e2ff'], pattern: 'plain',
    blurb: 'Whiskers first, opinions later. Mostly weight.' },
  { id: 'puffer', name: 'Pebble Puffer', rarity: 4, minKg: 0.5, maxKg: 1.6, price: 210,
    spots: { reed: 2, dock: 2, moon: 5 }, times: { dawn: 3, morning: 2, noon: 3, golden: 2, dusk: 4 },
    depth: 'deep', strength: 2.0, colors: ['#c9a86a', '#f0deb2', '#96753c', '#6b4e1e'], pattern: 'spots',
    blurb: 'Round as a river stone and twice as stubborn.' },
  { id: 'ancient', name: 'Ancient Lanternfish', rarity: 5, minKg: 3.0, maxKg: 8.0, price: 340,
    spots: { reed: 0, dock: 1, moon: 6 }, times: { dawn: 1, morning: 0, noon: 0, golden: 2, dusk: 8 },
    depth: 'deep', strength: 4.0, colors: ['#173a4a', '#7fd4c1', '#0d2430', '#ffe9a3'], pattern: 'glow',
    blurb: 'Its own lamp, lit since before the dock was built.' },
];

export const RARITY_NAMES = ['', 'Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
export const RARITY_WEIGHT = [0, 100, 46, 18, 6, 1.6];

export const RODS = [
  { id: 'bamboo', name: 'Bamboo Rod', cost: 0, hookWindow: 0.85, calm: 1.0,
    blurb: 'Your grandfather’s. Honest, bendy, enough.' },
  { id: 'willow', name: 'Willow Rod', cost: 180, hookWindow: 1.05, calm: 0.82,
    blurb: 'Softer tip: bites read longer, tension climbs slower.' },
  { id: 'lantern', name: 'Lantern Rod', cost: 450, hookWindow: 1.25, calm: 0.66,
    blurb: 'Glass-fibre and brass. The cove respects it.' },
];

export const LINES = [
  { id: 'cotton', name: 'Cotton Line', cost: 0, cap: 100, blurb: 'Snaps at full tension. Mind the surges.' },
  { id: 'braided', name: 'Braided Line', cost: 140, cap: 114, blurb: 'Holds 14% past the red. Forgives one mistake.' },
  { id: 'starline', name: 'Starline', cost: 380, cap: 130, blurb: 'Nearly unbreakable. Nearly.' },
];

export const BAITS = [
  { id: 'worm', name: 'Garden Worm', cost: 0, rare: 1.0, bite: 1.0, blurb: 'Free, wriggly, universally understood.' },
  { id: 'shrimp', name: 'Cove Shrimp', cost: 90, rare: 1.35, bite: 1.15, blurb: 'Rarer fish notice. Bites come sooner.' },
  { id: 'glow', name: 'Glow Lure', cost: 260, rare: 1.9, bite: 0.95, blurb: 'A small false moon. Deep things rise to it.' },
];

export const GOALS = [
  { id: 'six', name: 'Land 6 fish today', target: 6, reward: 60 },
  { id: 'rare', name: 'Land a Rare or better', target: 1, reward: 80 },
  { id: 'worth', name: 'Creel worth 350 coins', target: 350, reward: 100 },
  { id: 'perfect', name: 'Two perfect casts', target: 2, reward: 50 },
];

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) || SPECIES[0];
}

export function phaseAt(hour) {
  return PHASES.find((p) => hour >= p.from && hour < p.to) || PHASES[PHASES.length - 1];
}

export function clockLabel(hour) {
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
