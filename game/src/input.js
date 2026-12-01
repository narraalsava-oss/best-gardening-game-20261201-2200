// input.js — mouse and keyboard for Moonpetal Acres.
// Clicks go through render.hitAt so the geometry lives in exactly one place.

import { CROPS } from './crops.js';
import { hitAt, LAYOUT } from './render.js';
import { buyCanUpgrade, buySeed, clearDead, compostAt, endDay, harvestAt, plantSeed, say, sellAll, waterAt, weedAt } from './state.js';

export function attachInput(canvas, state, audio, onRequestFrame) {
  const ui = {
    // The can rests over the beds until the keeper moves the mouse, so the
    // first screen already shows the tool in hand.
    mouse: { x: 690, y: 330, inGarden: true },
    hoverBtn: null,
  };

  function toCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function playResult(result, sounds) {
    if (result === 'ok') return;
    audio.error();
    const notes = {
      occupied: 'Something already grows here.',
      weedy: 'Weeds first — pull them out.',
      noseed: 'No seeds of that kind left. Visit the Shop.',
      outofseason: 'That crop will not grow in this season.',
      tired: 'Out of energy — sleep to start a fresh day.',
      poor: 'Not enough coins.',
      empty: 'Nothing to do here.',
      notready: 'Not ripe yet — give it a few more days.',
      noweed: 'No weeds here.',
      rich: 'This soil is already rich.',
      alive: 'That plant is still growing.',
      nocrop: 'Unknown seed.',
      maxed: 'Already upgraded.',
    };
    if (notes[result]) say(state, notes[result]);
  }

  function clickPlot(index) {
    const plot = state.plots[index];
    if (plot.dead) { playResult(clearDead(state, index)); return; }
    if (state.tool === 'can') {
      const r = waterAt(state, index);
      if (r === 'ok') audio.water();
      playResult(r);
    } else if (state.tool === 'hand') {
      if (plot.crop) {
        const r = harvestAt(state, index);
        if (r === 'ok') audio.harvest();
        playResult(r);
      } else {
        // Handy shortcut: clicking an empty bed with the hand plants the selected seed.
        const r = plantSeed(state, index);
        if (r === 'ok') audio.plant();
        playResult(r);
      }
    } else if (state.tool === 'compost') {
      const r = compostAt(state, index);
      if (r === 'ok') audio.compost();
      playResult(r);
    } else if (state.tool === 'weed') {
      const r = weedAt(state, index);
      if (r === 'ok') audio.weed();
      playResult(r);
    }
  }

  function handleHit(hit) {
    audio.ensure();
    if (!hit) return;
    switch (hit.kind) {
      case 'plot': clickPlot(hit.index); break;
      case 'seed': {
        state.selectedSeed = hit.id;
        state.tool = 'hand'; // picking a seed means you are about to plant
        audio.click();
        const crop = CROPS.find((c) => c.id === hit.id);
        say(state, `${crop.name} selected — click an empty bed to plant.`);
        break;
      }
      case 'tool':
        state.tool = hit.tool;
        audio.click();
        say(state, { can: 'Watering can in hand.', hand: 'Harvest hand ready.', compost: 'Compost scoop ready.', weed: 'Weed puller ready.' }[hit.tool]);
        break;
      case 'sell': {
        const r = sellAll(state);
        if (r === 'ok') audio.coin();
        playResult(r);
        break;
      }
      case 'button':
        if (hit.id === 'shop') { state.shopOpen = true; audio.click(); }
        else if (hit.id === 'sleep') { sleep(); }
        else if (hit.id === 'help') { state.helpOpen = true; audio.click(); }
        else if (hit.id === 'sound') { toggleMute(); }
        else if (hit.id === 'pause') { state.paused = !state.paused; audio.click(); }
        break;
      case 'shop-buy': {
        const r = buySeed(state, hit.id, 1);
        if (r === 'ok') audio.coin();
        playResult(r);
        break;
      }
      case 'shop-can': {
        const r = buyCanUpgrade(state);
        if (r === 'ok') audio.coin();
        playResult(r);
        break;
      }
      case 'shop-close': state.shopOpen = false; audio.click(); break;
      case 'summary-ok':
        state.summary = null;
        audio.dayChime();
        break;
      case 'help-close': state.helpOpen = false; audio.click(); break;
      default: break;
    }
    onRequestFrame();
  }

  function sleep() {
    if (state.summary || state.shopOpen || state.helpOpen) return;
    const summary = endDay(state);
    if (summary.seasonChanged) audio.seasonFanfare();
    else audio.dayChime();
    onRequestFrame();
  }

  function toggleMute() {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
    say(state, state.muted ? 'Sound off.' : 'Sound on.');
  }

  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    ui.mouse = { x: p.x, y: p.y, inGarden: p.x >= LAYOUT.garden.x && p.x <= LAYOUT.garden.x + LAYOUT.garden.w };
    const hit = hitAt(p.x, p.y, state);
    ui.hoverBtn = hit && hit.kind === 'button' ? hit.id : null;
    state.hoverPlot = hit && hit.kind === 'plot' ? hit.index : -1;
    canvas.style.cursor = hit && hit.kind === 'plot' ? 'none' : 'default';
    onRequestFrame();
  });

  canvas.addEventListener('mouseleave', () => {
    ui.mouse = null;
    state.hoverPlot = -1;
    onRequestFrame();
  });

  canvas.addEventListener('click', (e) => {
    if (state.paused && !state.helpOpen) return;
    const p = toCanvas(e);
    handleHit(hitAt(p.x, p.y, state));
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k >= '1' && k <= '8') {
      const crop = CROPS[Number(k) - 1];
      state.selectedSeed = crop.id;
      state.tool = 'hand';
      audio.ensure();
      say(state, `${crop.name} selected — click an empty bed to plant.`);
      onRequestFrame();
      return;
    }
    if (k === 'w') { state.tool = 'can'; audio.ensure(); onRequestFrame(); }
    else if (k === 'e') { state.tool = 'hand'; audio.ensure(); onRequestFrame(); }
    else if (k === 'c') { state.tool = 'compost'; audio.ensure(); onRequestFrame(); }
    else if (k === 'r') { state.tool = 'weed'; audio.ensure(); onRequestFrame(); }
    else if (k === 'enter') { audio.ensure(); sleep(); }
    else if (k === 'p') { state.paused = !state.paused; onRequestFrame(); }
    else if (k === 'h') { state.helpOpen = !state.helpOpen; onRequestFrame(); }
    else if (k === 'm') { toggleMute(); onRequestFrame(); }
    else if (k === 'escape') {
      state.shopOpen = false;
      state.helpOpen = false;
      state.summary = null;
      onRequestFrame();
    }
  });

  return ui;
}
