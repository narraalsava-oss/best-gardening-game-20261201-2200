// state.js — the whole game state and the day cycle that moves it.
// One state object; everything the renderer and the input handler need lives here.

import { CROPS, cropById, dailyGrowth, harvestYield, isMature, seasonGrowth } from './crops.js';
import { DAYS_PER_YEAR, rollWeather, seasonOfDay } from './seasons.js';
import { dryPlot, rainSoaks, waterPlot } from './water.js';
import { applyCompost, maybeSproutWeed, pullWeed, restPlot, spendForHarvest } from './soil.js';

export const BED_COLS = 6;
export const BED_ROWS = 4;
export const PLOT_COUNT = BED_COLS * BED_ROWS;
export const ENERGY_PER_DAY = 100;
export const START_COINS = 60;

// Small deterministic RNG so shot presets and weather rolls are repeatable.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function emptyPlot() {
  return { crop: null, age: 0, moisture: 55, fertility: 62, weed: false, wateredToday: false };
}

export function freshState(seed = 20261201) {
  const rng = mulberry32(seed);
  const plots = [];
  for (let i = 0; i < PLOT_COUNT; i++) plots.push(emptyPlot());
  return {
    day: 1,
    coins: START_COINS,
    energy: ENERGY_PER_DAY,
    weather: 'sunny',
    tomorrowWeather: rollWeather(rng, 0),
    plots,
    seeds: { dewlettuce: 4, sunpetal: 3, snowpea: 2, frostturnip: 2, moonberry: 2, goldencorn: 2, startomato: 2, emberpumpkin: 1 },
    harvest: {},
    selectedSeed: 'sunpetal',
    tool: 'can', // can | hand | trowel | compost | weed
    canLevel: 1,
    log: [],
    dayStats: { planted: 0, watered: 0, harvested: 0, earned: 0, sold: 0 },
    summary: null, // the end-of-day summary shown as a modal
    shopOpen: false,
    helpOpen: false,
    paused: false,
    muted: false,
    gameOver: false,
    goals: [
      { id: 'first-harvest', text: 'Harvest 5 crops', done: false, reward: 25, check: (s) => s.totalHarvested >= 5 },
      { id: 'rich-keeper', text: 'Hold 200 coins at once', done: false, reward: 40, check: (s) => s.coins >= 200 },
      { id: 'full-bed', text: 'Fill one bed (6 crops)', done: false, reward: 30, check: (s) => s.plots.filter((p) => p.crop).length >= 6 },
      { id: 'moon-glow', text: 'Harvest a Moonberry', done: false, reward: 35, check: (s) => (s.harvestedEver.moonberry || 0) >= 1 },
    ],
    totalHarvested: 0,
    totalEarned: 0,
    harvestedEver: {},
    rng,
    seed,
    particles: [],
    floats: [], // floating "+1" texts
    hoverPlot: -1,
    hoverSeed: null,
    message: '',
    messageAt: 0,
  };
}

export function say(state, text) {
  state.log.unshift(text);
  if (state.log.length > 5) state.log.pop();
  state.message = text;
  state.messageAt = Date.now();
}

export function spendEnergy(state, amount) {
  if (state.energy < amount) {
    say(state, 'Out of energy — sleep to start a fresh day.');
    return false;
  }
  state.energy -= amount;
  return true;
}

// ---- actions (each one answers at once: state changes + a particle + a sound cue) ----

export function plantSeed(state, index) {
  const plot = state.plots[index];
  const crop = cropById(state.selectedSeed);
  if (!crop) return 'noseed';
  if (plot.crop) return 'occupied';
  if (plot.weed) return 'weedy';
  if ((state.seeds[crop.id] || 0) <= 0) return 'noseed';
  const season = seasonOfDay(state.day);
  if (seasonGrowth(crop, season) === 0) return 'outofseason';
  if (!spendEnergy(state, 1)) return 'tired';
  state.seeds[crop.id] -= 1;
  plot.crop = crop.id;
  plot.age = 0;
  state.dayStats.planted += 1;
  burst(state, index, '#7ec850', 8);
  say(state, `Planted ${crop.name}. Keep it watered!`);
  return 'ok';
}

export function waterAt(state, index) {
  const plot = state.plots[index];
  if (!spendEnergy(state, state.canLevel === 2 ? 2 : 1)) return 'tired';
  waterPlot(plot, state.canLevel);
  state.dayStats.watered += 1;
  burst(state, index, '#5aa8e8', 10);
  if (state.canLevel === 2) {
    // Wide spout: neighbours drink too.
    const x = index % BED_COLS;
    const y = Math.floor(index / BED_COLS);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && nx < BED_COLS && ny >= 0 && ny < BED_ROWS) {
          const n = state.plots[ny * BED_COLS + nx];
          waterPlot(n, 2);
        }
      }
    }
    say(state, 'Wide spout — the whole patch drinks.');
  } else {
    say(state, 'Watered. The soil drinks it in.');
  }
  return 'ok';
}

export function harvestAt(state, index) {
  const plot = state.plots[index];
  if (!plot.crop) return 'empty';
  const crop = cropById(plot.crop);
  if (!isMature(crop, plot.age)) return 'notready';
  if (!spendEnergy(state, 1)) return 'tired';
  const amount = harvestYield(crop, plot.fertility);
  state.harvest[crop.id] = (state.harvest[crop.id] || 0) + amount;
  state.harvestedEver[crop.id] = (state.harvestedEver[crop.id] || 0) + amount;
  state.totalHarvested += amount;
  state.dayStats.harvested += amount;
  spendForHarvest(plot);
  burst(state, index, crop.fruit, 12);
  floatText(state, index, `+${amount} ${crop.short}`);
  if (crop.regrow > 0) {
    plot.age = crop.days * 0.55; // falls back to growing stage, fruits again
    say(state, `Harvested ${amount} ${crop.name} — it will fruit again in ${crop.regrow} days.`);
  } else {
    plot.crop = null;
    plot.age = 0;
    say(state, `Harvested ${amount} ${crop.name}. The bed rests now.`);
  }
  checkGoals(state);
  return 'ok';
}

export function compostAt(state, index) {
  const plot = state.plots[index];
  if (state.coins < 5) return 'poor';
  if (!applyCompost(plot)) return 'rich';
  if (!spendEnergy(state, 1)) return 'tired';
  state.coins -= 5;
  burst(state, index, '#8a5a2b', 8);
  say(state, 'Compost worked into the soil. Rich and dark.');
  return 'ok';
}

export function weedAt(state, index) {
  const plot = state.plots[index];
  if (!plot.weed) return 'noweed';
  if (!spendEnergy(state, 1)) return 'tired';
  pullWeed(plot);
  burst(state, index, '#6fae3e', 6);
  say(state, 'Weed pulled. The bed can breathe again.');
  return 'ok';
}

export function clearDead(state, index) {
  const plot = state.plots[index];
  if (!plot.crop) return 'empty';
  if (!plot.dead) return 'alive';
  if (!spendEnergy(state, 1)) return 'tired';
  plot.crop = null;
  plot.age = 0;
  plot.dead = false;
  plot.fertility = Math.max(0, plot.fertility - 5);
  say(state, 'Cleared the withered plant.');
  return 'ok';
}

export function sellAll(state) {
  let total = 0;
  let count = 0;
  for (const [id, n] of Object.entries(state.harvest)) {
    if (n <= 0) continue;
    const crop = cropById(id);
    total += n * crop.sell;
    count += n;
  }
  if (count === 0) return 'empty';
  state.harvest = {};
  state.coins += total;
  state.totalEarned += total;
  state.dayStats.earned += total;
  state.dayStats.sold += count;
  say(state, `Sold ${count} produce for ${total} coins.`);
  checkGoals(state);
  return 'ok';
}

export function buySeed(state, cropId, n = 1) {
  const crop = cropById(cropId);
  if (!crop) return 'nocrop';
  const cost = crop.seedCost * n;
  if (state.coins < cost) return 'poor';
  state.coins -= cost;
  state.seeds[cropId] = (state.seeds[cropId] || 0) + n;
  say(state, `Bought ${n}× ${crop.name} seed for ${cost} coins.`);
  return 'ok';
}

export function buyCanUpgrade(state) {
  if (state.canLevel >= 2) return 'maxed';
  if (state.coins < 60) return 'poor';
  state.coins -= 60;
  state.canLevel = 2;
  say(state, 'Wide-spout can! One pour waters a whole patch.');
  return 'ok';
}

export function checkGoals(state) {
  for (const goal of state.goals) {
    if (!goal.done && goal.check(state)) {
      goal.done = true;
      state.coins += goal.reward;
      state.totalEarned += goal.reward;
      say(state, `Goal done: ${goal.text} — earned ${goal.reward} coins!`);
    }
  }
}

// ---- the day cycle ----

export function endDay(state) {
  const season = seasonOfDay(state.day);
  const nextDay = state.day + 1;
  const nextSeason = seasonOfDay(nextDay);
  const seasonChanged = nextSeason !== season;
  const stats = { ...state.dayStats };

  // Weather first: rain soaks, everything else dries.
  const weather = state.tomorrowWeather;
  for (const plot of state.plots) {
    if (weather === 'rain') rainSoaks(plot);
    else dryPlot(plot, weather, season);
  }
  // Crops grow on the day that just passed.
  let withered = 0;
  for (const plot of state.plots) {
    if (plot.crop) {
      const crop = cropById(plot.crop);
      if (seasonChanged && seasonGrowth(crop, nextSeason) === 0) {
        plot.dead = true; // out-of-season crops wither at the change
        withered += 1;
        continue;
      }
      const gain = dailyGrowth(crop, season, plot.moisture, plot.fertility, plot.weed);
      plot.age += gain;
    }
    restPlot(plot);
    maybeSproutWeed(plot, state.rng, season);
  }

  state.day = nextDay;
  state.weather = weather;
  state.tomorrowWeather = rollWeather(state.rng, nextSeason);
  state.energy = ENERGY_PER_DAY;
  state.dayStats = { planted: 0, watered: 0, harvested: 0, earned: 0, sold: 0 };
  state.summary = {
    day: nextDay - 1,
    ...stats,
    weather,
    seasonChanged,
    nextSeason,
    withered,
    coins: state.coins,
  };
  if (seasonChanged) {
    say(state, `A new season — ${['Spring', 'Summer', 'Autumn', 'Winter'][nextSeason]} has arrived.`);
  }
  checkGoals(state);
  return state.summary;
}

// One-line counts for the bottom bar and the screen-reader status line.
export function plotSummary(state) {
  let growing = 0;
  let ripe = 0;
  let thirsty = 0;
  for (const plot of state.plots) {
    if (!plot.crop || plot.dead) continue;
    growing += 1;
    if (isMature(cropById(plot.crop), plot.age)) ripe += 1;
    if (plot.moisture < 20) thirsty += 1;
  }
  return { growing, ripe, thirsty };
}

// ---- particles & floating text (juice, drawn by the renderer) ----

export function burst(state, index, color, n) {
  const x = index % BED_COLS;
  const y = Math.floor(index / BED_COLS);
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x, y, color,
      dx: (state.rng() - 0.5) * 1.6,
      dy: -state.rng() * 1.8 - 0.4,
      life: 0.55 + state.rng() * 0.35,
      t: 0,
      size: 2 + state.rng() * 3,
    });
  }
}

export function floatText(state, index, text) {
  state.floats.push({ index, text, t: 0, life: 1.1 });
}

export function stepFx(state, dt) {
  for (const p of state.particles) {
    p.t += dt;
    p.x += p.dx * dt * 30;
    p.y += p.dy * dt * 30;
    p.dy += dt * 2.2;
  }
  state.particles = state.particles.filter((p) => p.t < p.life);
  for (const f of state.floats) f.t += dt;
  state.floats = state.floats.filter((f) => f.t < f.life);
}
