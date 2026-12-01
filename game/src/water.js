// water.js — moisture: what the watering can does, how soil dries, what rain does.
// Moisture lives on each plot (0..100) and carries between days.

import { WEATHERS } from './seasons.js';

export const MOISTURE_MAX = 100;
export const THIRSTY_BELOW = 20; // crops stop growing under this
export const WELL_WATERED_AT = 60; // growth bonus above this

// A watering-can pour. Level 1 waters one plot; level 2 waters the plot and
// its neighbours (the "wide spout" upgrade from the shop).
export function waterPlot(plot, canLevel) {
  plot.moisture = MOISTURE_MAX;
  plot.wateredToday = true;
  return canLevel;
}

// Daily moisture change for one plot: weather drains it, rain refills it,
// crops drink a little, empty beds dry slower.
export function dryPlot(plot, weatherKey, seasonIndex) {
  const weather = WEATHERS[weatherKey];
  let drain = weather.drain;
  if (seasonIndex === 1) drain += 6; // Summer sun bakes the beds
  if (seasonIndex === 3) drain -= 8; // Winter cold holds moisture
  if (plot.crop) drain += 4; // a growing plant drinks
  plot.moisture = Math.max(0, Math.min(MOISTURE_MAX, plot.moisture - drain));
  plot.wateredToday = false;
}

// Rain soaks the whole garden at once.
export function rainSoaks(plot) {
  plot.moisture = MOISTURE_MAX;
  plot.wateredToday = true;
}

export function moistureLabel(moisture) {
  if (moisture >= 80) return 'Soaked';
  if (moisture >= 60) return 'Moist';
  if (moisture >= 40) return 'Damp';
  if (moisture >= 20) return 'Dry';
  return 'Parched';
}

// Does this plot's crop need a drink before the day ends?
export function needsWater(plot) {
  return !!plot.crop && !plot.dead && plot.moisture < 40;
}

export function moistureColor(moisture) {
  if (moisture >= 60) return '#3d7ab8';
  if (moisture >= 40) return '#6a9a4f';
  if (moisture >= 20) return '#b08a3e';
  return '#b0523a';
}
