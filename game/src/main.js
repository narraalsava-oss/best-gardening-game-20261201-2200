// main.js — bootstrap, the game loop, and the shot presets.
// The loop draws every animation frame so bees drift, petals fall and the
// watering can follows the cursor; the garden itself only changes on clicks
// and on sleeping. ?shot= start | mid | harvest | autumn stages the garden
// for screenshots — the same code path a player starts from, with the beds
// already tended, so the first screen shows the whole game.

import { CROPS, cropById } from './crops.js';
import { freshState, endDay, plotSummary, say, stepFx } from './state.js';
import { createAudio } from './audio.js';
import { attachInput } from './input.js';
import { drawFrame, W, H } from './render.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
canvas.width = W;
canvas.height = H;

const audio = createAudio();
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot') || 'start';

// ---- shot presets: the same fresh game, with the beds already tended ----

function stageGarden(state, plan) {
  // plan: array of [plotIndex, cropId, ageDays, moisture, fertility]
  for (const [index, cropId, age, moisture, fertility] of plan) {
    const plot = state.plots[index];
    plot.crop = cropId;
    plot.age = age;
    plot.moisture = moisture;
    plot.fertility = fertility;
  }
}

function buildState() {
  const state = freshState(20261201);
  if (shot === 'mid' || shot === 'harvest' || shot === 'autumn') {
    // Fast-forward the same game a few days so growth is visible.
    stageGarden(state, [
      [0, 'dewlettuce', 2.0, 80, 70], [1, 'sunpetal', 2.2, 70, 65], [2, 'sunpetal', 1.1, 60, 60],
      [3, 'moonberry', 3.4, 85, 75], [4, 'moonberry', 1.6, 55, 62], [5, 'startomato', 4.2, 75, 70],
      [6, 'goldencorn', 2.6, 65, 58], [7, 'sunpetal', 3.0, 90, 80], [8, 'dewlettuce', 1.4, 50, 55],
      [9, 'moonberry', 4.8, 70, 68], [10, 'startomato', 2.1, 60, 60], [11, 'dewlettuce', 0.6, 45, 52],
      [12, 'goldencorn', 3.8, 80, 72], [13, 'sunpetal', 0.4, 40, 50], [14, 'snowpea', 1.9, 60, 64],
      [15, 'frostturnip', 2.5, 70, 66], [16, 'moonberry', 0.8, 55, 58], [17, 'dewlettuce', 1.8, 65, 60],
      [18, 'dewlettuce', 1.5, 72, 68], [19, 'sunpetal', 2.6, 66, 62], [20, 'moonberry', 3.1, 78, 70],
      [21, 'startomato', 1.7, 60, 58], [22, 'snowpea', 2.2, 64, 62], [23, 'frostturnip', 3.4, 76, 70],
    ]);
    state.day = shot === 'mid' ? 4 : shot === 'harvest' ? 6 : 16;
    state.weather = shot === 'mid' ? 'rain' : 'sunny';
    state.tomorrowWeather = 'sunny';
  } else {
    // Start: a keeper's first morning, beds already half-tended by the
    // previous keeper, so the first screen shows the whole game.
    stageGarden(state, [
      [0, 'dewlettuce', 1.2, 75, 70], [1, 'sunpetal', 2.1, 65, 62], [2, 'sunpetal', 0.5, 55, 58],
      [3, 'moonberry', 2.8, 80, 74], [4, 'moonberry', 0.9, 50, 60], [5, 'startomato', 3.6, 70, 68],
      [6, 'goldencorn', 1.4, 60, 56], [7, 'sunpetal', 3.0, 88, 82], [8, 'dewlettuce', 0.3, 45, 52],
      [9, 'moonberry', 4.6, 72, 70], [10, 'startomato', 1.2, 58, 60], [11, 'dewlettuce', 1.9, 62, 64],
      [12, 'goldencorn', 2.2, 66, 60], [13, 'sunpetal', 1.7, 58, 55], [14, 'snowpea', 2.4, 68, 66],
      [15, 'frostturnip', 3.1, 74, 70], [16, 'moonberry', 0.6, 52, 58], [17, 'dewlettuce', 0.9, 48, 54],
      [18, 'dewlettuce', 1.6, 70, 66], [19, 'sunpetal', 0.8, 55, 58], [20, 'moonberry', 2.0, 72, 68],
      [21, 'startomato', 2.8, 68, 64], [22, 'snowpea', 1.1, 58, 60], [23, 'frostturnip', 1.9, 62, 62],
    ]);
    state.day = 1;
    state.weather = 'sunny';
  }
  if (shot === 'harvest') {
    // A basket already half full, and several crops ripe for the picking.
    state.harvest = { dewlettuce: 4, sunpetal: 2, moonberry: 3 };
    state.coins = 128;
    state.plots[0].age = 2.0; // ripe lettuce
    state.plots[7].age = 3.0; // ripe sunpetal
    state.plots[9].age = 5.0; // ripe moonberry
    state.plots[5].age = 6.0; // ripe tomato
  }
  if (shot === 'autumn') {
    // A fresh Autumn garden: clear the Spring beds first, then stage Autumn crops.
    for (const plot of state.plots) {
      plot.crop = null; plot.age = 0; plot.weed = false; plot.dead = false;
    }
    stageGarden(state, [
      [0, 'emberpumpkin', 6.4, 78, 76], [1, 'goldencorn', 5.0, 70, 68], [2, 'emberpumpkin', 3.2, 62, 60],
      [3, 'goldencorn', 4.6, 80, 72], [4, 'startomato', 5.8, 66, 64], [5, 'emberpumpkin', 1.8, 58, 56],
      [6, 'goldencorn', 2.4, 60, 58], [7, 'emberpumpkin', 7.0, 85, 80], [18, 'frostturnip', 2.2, 64, 62],
      [19, 'snowpea', 1.5, 60, 60],
    ]);
    state.coins = 96;
    state.harvest = { goldencorn: 4, emberpumpkin: 1 };
  }
  // The inspector opens on a ripe crop, so the first screen shows the whole
  // loop: a crop, its growth, its water and its soil.
  state.hoverPlot = shot === 'harvest' ? 9 : 7;
  return state;
}

const state = buildState();
say(state, 'Welcome to Moonpetal Acres. Pick a seed, plant it, and keep it watered.');
if (shot === 'autumn') say(state, 'Autumn has arrived — pumpkins and corn are the season’s pride.');

let ui = attachInput(canvas, state, audio, () => { /* redrawn every frame anyway */ });

// ---- the loop ----

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  stepFx(state, dt);
  const ctx = canvas.getContext('2d');
  drawFrame(ctx, state, ui, now / 1000);
  // Screen-reader status line, updated rarely.
  if (statusEl && frame.count % 60 === 0) {
    const { growing, ripe } = plotSummary(state);
    statusEl.textContent = `Moonpetal Acres. Day ${state.day}. ${state.coins} coins. ${growing} crops growing, ${ripe} ripe.`;
  }
  frame.count = (frame.count || 0) + 1;
  requestAnimationFrame(frame);
}
frame.count = 0;
requestAnimationFrame(frame);

// Expose the state for play-testing in the browser console.
window.__moonpetal = { state, endDay, cropById, CROPS };
