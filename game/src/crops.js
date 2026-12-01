// crops.js — every crop in Moonpetal Acres: its data, its seasons, its growth.
// Crops are pure data plus small pure helpers. No DOM, no canvas here.

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

// Growth stages every crop passes through: 0 seed, 1 sprout, 2 growing, 3 mature.
// Regrow crops harvest at stage 3 and fall back to stage 2 instead of clearing.
export const STAGES = ['seed', 'sprout', 'growing', 'mature'];

export const CROPS = [
  {
    id: 'dewlettuce', name: 'Dew Lettuce', short: 'Lettuce',
    days: 2, seedCost: 4, yield: 2, sell: 6,
    fav: 0, ok: [0, 1], // Spring favourite, also grows in Summer
    regrow: 0, thirst: 18,
    blurb: 'Crisp and quick. The first thing any keeper plants.',
    leaf: '#7ec850', fruit: '#a8e063', stem: '#4d8f2f',
  },
  {
    id: 'sunpetal', name: 'Sunpetal', short: 'Sunpetal',
    days: 3, seedCost: 6, yield: 1, sell: 14,
    fav: 0, ok: [0, 1],
    regrow: 0, thirst: 20,
    blurb: 'A golden flower that follows the sun. Spring’s pride.',
    leaf: '#5da83c', fruit: '#ffd23e', stem: '#3e7d26',
  },
  {
    id: 'snowpea', name: 'Snow Pea', short: 'Snow Pea',
    days: 3, seedCost: 7, yield: 2, sell: 11,
    fav: 3, ok: [3, 0], // Winter favourite, also Spring
    regrow: 2, thirst: 14,
    blurb: 'Sweet pods that shrug off frost. Keeps giving all Winter.',
    leaf: '#4f9e57', fruit: '#8fd694', stem: '#2f6b3a',
  },
  {
    id: 'frostturnip', name: 'Frost Turnip', short: 'Turnip',
    days: 4, seedCost: 8, yield: 1, sell: 18,
    fav: 3, ok: [3, 0],
    regrow: 0, thirst: 12,
    blurb: 'A pale root that sweetens after a cold night.',
    leaf: '#6fb7d9', fruit: '#f2f6ff', stem: '#4a8ab0',
  },
  {
    id: 'moonberry', name: 'Moonberry', short: 'Moonberry',
    days: 5, seedCost: 12, yield: 3, sell: 12,
    fav: 1, ok: [1, 0], // Summer favourite
    regrow: 2, thirst: 22,
    blurb: 'Violet berries that glow at dusk. Harvest, and it fruits again.',
    leaf: '#5b7a3a', fruit: '#8b5cf6', stem: '#3c5a24',
  },
  {
    id: 'goldencorn', name: 'Golden Corn', short: 'Corn',
    days: 5, seedCost: 10, yield: 2, sell: 16,
    fav: 2, ok: [2, 1], // Autumn favourite
    regrow: 0, thirst: 24,
    blurb: 'Tall golden stalks, the backbone of an Autumn harvest.',
    leaf: '#6fae3e', fruit: '#ffc93c', stem: '#4e8a2a',
  },
  {
    id: 'startomato', name: 'Star Tomato', short: 'Tomato',
    days: 6, seedCost: 14, yield: 3, sell: 13,
    fav: 1, ok: [1, 2],
    regrow: 3, thirst: 26,
    blurb: 'Star-shaped leaves, ruby fruit. A Summer classic that keeps on giving.',
    leaf: '#3f8f3a', fruit: '#e8442e', stem: '#2c6b28',
  },
  {
    id: 'emberpumpkin', name: 'Ember Pumpkin', short: 'Pumpkin',
    days: 7, seedCost: 18, yield: 1, sell: 55,
    fav: 2, ok: [2],
    regrow: 0, thirst: 28,
    blurb: 'Slow, heavy, worth a fortune. The Autumn showpiece.',
    leaf: '#4e8a2a', fruit: '#ff7a1a', stem: '#33591c',
  },
];

export function cropById(id) {
  return CROPS.find((c) => c.id === id) || null;
}

// Growth multiplier for a crop in a season: 1.0 in its favourite season,
// 0.6 in its other allowed season, 0 outside them (it cannot be planted there).
export function seasonGrowth(crop, seasonIndex) {
  if (seasonIndex === crop.fav) return 1;
  if (crop.ok.includes(seasonIndex)) return 0.6;
  return 0;
}

// How much a plot's crop grows in one day, given moisture, fertility and weeds.
export function dailyGrowth(crop, seasonIndex, moisture, fertility, weedy) {
  if (moisture < 20) return 0; // thirsty crops do not grow
  let rate = seasonGrowth(crop, seasonIndex);
  if (rate === 0) return 0;
  if (moisture >= 60) rate *= 1.15; // well watered grows a touch faster
  if (fertility >= 80) rate *= 1.2; // rich soil
  else if (fertility < 30) rate *= 0.75; // tired soil
  if (weedy) rate *= 0.6; // weeds steal the light
  return rate;
}

// Yield of one harvest: base yield plus a bonus crop from very rich soil.
export function harvestYield(crop, fertility) {
  return crop.yield + (fertility >= 80 ? 1 : 0);
}

// Stage (0..3) from age in days. Mature at age >= days.
export function growthStage(crop, ageDays) {
  if (ageDays <= 0) return 0;
  const p = ageDays / crop.days;
  if (p >= 1) return 3;
  if (p >= 0.6) return 2;
  if (p >= 0.25) return 1;
  return 0;
}

export function isMature(crop, ageDays) {
  return ageDays >= crop.days;
}

// Coins earned per day of growing — the portfolio number the shop shows.
export function coinsPerDay(crop) {
  const total = crop.yield * crop.sell;
  return ((total - crop.seedCost) / crop.days).toFixed(1);
}

// What the shop calls a crop in this season: favourite, grows, or out of season.
export function seasonLabel(crop, seasonIndex) {
  if (seasonIndex === crop.fav) return 'Season favourite ★';
  if (crop.ok.includes(seasonIndex)) return 'Grows now';
  return 'Out of season';
}
