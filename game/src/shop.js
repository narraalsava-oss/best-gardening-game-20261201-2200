// shop.js — the seed shop and the keeper's goals.
// The shop is a modal drawn over the garden; buying is instant and honest:
// no seed is sold that the season forbids, and prices are printed on the packet.

import { CROPS, coinsPerDay, cropById, seasonGrowth, seasonLabel } from './crops.js';
import { seasonOfDay } from './seasons.js';
import { COMPOST_COST } from './soil.js';

export const CAN_UPGRADE_COST = 60;

export function shopLines(state) {
  const season = seasonOfDay(state.day);
  return CROPS.map((crop) => {
    const inSeason = seasonGrowth(crop, season) > 0;
    const fav = season === crop.fav;
    return {
      crop,
      inSeason,
      fav,
      owned: state.seeds[crop.id] || 0,
      profitPerDay: coinsPerDay(crop),
      tag: seasonLabel(crop, season),
    };
  });
}

export function shopAfford(state, crop) {
  return state.coins >= crop.seedCost;
}

// The keeper's goals: short, visible, rewarding. Checked after every harvest
// and sale by state.checkGoals; listed here for the renderer.
export function goalLines(state) {
  return state.goals.map((g) => ({
    text: g.text,
    done: g.done,
    reward: g.reward,
  }));
}

export function basketValue(state) {
  let total = 0;
  let count = 0;
  for (const [id, n] of Object.entries(state.harvest)) {
    if (n <= 0) continue;
    total += n * cropById(id).sell;
    count += n;
  }
  return { total, count };
}

export function compostPrice() {
  return COMPOST_COST;
}
