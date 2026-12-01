// soil.js — fertility and weeds: the long memory of a bed.
// Fertility lives on each plot (0..100) and carries between days. Harvests
// spend it, compost restores it, an empty bed resting recovers on its own.

export const FERTILITY_MAX = 100;

export const COMPOST_COST = 5;
export const COMPOST_BOOST = 35;
export const HARVEST_DRAIN = 15; // fertility a harvest spends
export const REST_RECOVERY = 6; // fertility an empty bed regains per day
export const GROW_DRAIN = 2; // fertility a growing crop sips per day

// Compost: pour a scoop on a plot. Returns true when it worked.
export function applyCompost(plot) {
  if (plot.fertility >= FERTILITY_MAX) return false;
  plot.fertility = Math.min(FERTILITY_MAX, plot.fertility + COMPOST_BOOST);
  return true;
}

// A harvest spends the bed's fertility.
export function spendForHarvest(plot) {
  plot.fertility = Math.max(0, plot.fertility - HARVEST_DRAIN);
}

// Daily fertility change: growing crops sip, resting beds recover.
export function restPlot(plot) {
  if (plot.crop) {
    plot.fertility = Math.max(0, plot.fertility - GROW_DRAIN);
  } else if (!plot.weed) {
    plot.fertility = Math.min(FERTILITY_MAX, plot.fertility + REST_RECOVERY);
  }
}

// Weeds: they sprout on moist, empty beds and slow the crops beside them.
export function maybeSproutWeed(plot, rng, seasonIndex) {
  if (plot.crop || plot.weed) return false;
  if (plot.moisture < 40) return false;
  const chance = seasonIndex === 0 ? 0.16 : 0.09; // Spring weeds are eager
  if (rng() < chance) {
    plot.weed = true;
    return true;
  }
  return false;
}

export function pullWeed(plot) {
  if (!plot.weed) return false;
  plot.weed = false;
  plot.fertility = Math.min(FERTILITY_MAX, plot.fertility + 3); // roots loosen the soil
  return true;
}

export function fertilityLabel(fertility) {
  if (fertility >= 80) return 'Rich';
  if (fertility >= 55) return 'Good';
  if (fertility >= 30) return 'Tired';
  return 'Spent';
}

// Is this bed too spent to feed another crop well? The shop and inspector use it.
export function isSpent(plot) {
  return plot.fertility < 30;
}

export function fertilityColor(fertility) {
  if (fertility >= 80) return '#4e8a2a';
  if (fertility >= 55) return '#7a9a3a';
  if (fertility >= 30) return '#b08a3e';
  return '#a0522d';
}

// Neighbours of a plot index in a beds grid (for the wide-spout can and weeds).
export function neighbours(index, cols, rows) {
  const out = [];
  const x = index % cols;
  const y = Math.floor(index / cols);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && nx < cols && ny >= 0 && ny < rows) out.push(ny * cols + nx);
    }
  }
  return out;
}
