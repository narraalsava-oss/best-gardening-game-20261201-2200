// render.js — every pixel of Moonpetal Acres, drawn on one canvas.
// The garden is the hero: beds are the biggest thing on screen, the panels
// frame them, and the cover-shot checklist (staged beds, can in hand, seed &
// harvest inventory, season calendar) is always visible at once.

import { CROPS, cropById, growthStage, isMature } from './crops.js';
import { DAYS_PER_SEASON, SEASONS, WEATHERS, calendarCells, paletteFor, seasonOfDay, dayOfSeason, yearOfDay } from './seasons.js';
import { moistureColor, moistureLabel } from './water.js';
import { fertilityColor, fertilityLabel } from './soil.js';
import { BED_COLS, BED_ROWS, PLOT_COUNT, ENERGY_PER_DAY, plotSummary } from './state.js';
import { basketValue, goalLines, shopLines, CAN_UPGRADE_COST } from './shop.js';

export const W = 1280;
export const H = 900;

// ---- layout geometry (shared with input.js through hitAt) ----
export const LAYOUT = {
  top: { h: 56 },
  left: { x: 0, w: 232 },
  right: { x: 1024, w: 256 },
  garden: { x: 232, y: 56, w: 792, h: 792 },
  bottom: { y: 848, h: 52 },
  bed: { x: 252, y: 76, w: 752, plotW: 112, plotH: 150, gapX: 10, gapY: 12, bedH: 176 },
};

export function plotRect(index) {
  const { bed, garden } = LAYOUT;
  const col = index % BED_COLS;
  const row = Math.floor(index / BED_COLS);
  const x = bed.x + 14 + col * (bed.plotW + bed.gapX);
  const y = bed.y + row * (bed.bedH + bed.gapY) + 13;
  return { x, y, w: bed.plotW, h: bed.plotH };
}

export function plotCenter(index) {
  const r = plotRect(index);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '400', font = 'system-ui, sans-serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

// Word-wrap a string into at most 3 lines inside maxWidth, drawing them.
function wrapText(ctx, str, x, y, maxWidth, size, color, lineHeight) {
  ctx.font = `400 ${size}px system-ui, sans-serif`;
  const words = str.split(' ');
  const lines = [''];
  for (const word of words) {
    const test = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && lines[lines.length - 1]) {
      lines.push(word);
    } else {
      lines[lines.length - 1] = test;
    }
  }
  lines.slice(0, 3).forEach((line, i) => text(ctx, line, x, y + i * lineHeight, size, color, 'left', '400'));
  return lines.slice(0, 3);
}

// ---- crop drawing: each crop recognisable at every stage ----

function drawSprout(ctx, x, y, s, leaf) {
  ctx.strokeStyle = '#3e7d26';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 8 * s); ctx.stroke();
  ctx.fillStyle = leaf;
  ctx.beginPath(); ctx.ellipse(x - 5 * s, y - 7 * s, 5 * s, 3 * s, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 5 * s, y - 7 * s, 5 * s, 3 * s, 0.5, 0, Math.PI * 2); ctx.fill();
}

function drawLeaves(ctx, x, y, s, leaf, count) {
  ctx.fillStyle = leaf;
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (i - (count - 1) / 2) * 0.7;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * 12 * s, y + Math.sin(a) * 12 * s, 8 * s, 4.5 * s, a, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawCrop(ctx, crop, stage, cx, baseY, s, t) {
  // t is the animation clock (seconds) — a gentle sway so the garden breathes.
  const sway = Math.sin(t * 1.4 + cx * 0.05) * 1.5 * s;
  const x = cx + sway;
  if (stage === 0) {
    // Seed: three dots in a little mound.
    ctx.fillStyle = '#e8d9a8';
    for (const dx of [-7, 0, 7]) {
      ctx.beginPath(); ctx.arc(x + dx * s, baseY - 4 * s, 2.6 * s, 0, Math.PI * 2); ctx.fill();
    }
    return;
  }
  if (stage === 1) { drawSprout(ctx, x, baseY, s * 1.4, crop.leaf); return; }

  // Stem.
  const height = stage === 2 ? 26 : 38;
  ctx.strokeStyle = crop.stem;
  ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.moveTo(x, baseY); ctx.lineTo(x, baseY - height * s); ctx.stroke();

  if (stage === 2) { drawLeaves(ctx, x, baseY - height * s * 0.6, s, crop.leaf, 4); return; }

  // Mature: each crop's own fruit, drawn big and distinct.
  drawLeaves(ctx, x, baseY - height * s * 0.55, s * 1.1, crop.leaf, 5);
  ctx.fillStyle = crop.fruit;
  switch (crop.id) {
    case 'emberpumpkin': {
      ctx.beginPath(); ctx.ellipse(x, baseY - 14 * s, 17 * s, 14 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c85a10'; ctx.lineWidth = 1.5 * s;
      ctx.beginPath(); ctx.ellipse(x, baseY - 14 * s, 10 * s, 14 * s, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = crop.stem; ctx.lineWidth = 3 * s;
      ctx.beginPath(); ctx.moveTo(x, baseY - 26 * s); ctx.lineTo(x + 3 * s, baseY - 32 * s); ctx.stroke();
      break;
    }
    case 'goldencorn': {
      ctx.strokeStyle = crop.stem; ctx.lineWidth = 4 * s;
      ctx.beginPath(); ctx.moveTo(x, baseY); ctx.lineTo(x, baseY - 58 * s); ctx.stroke();
      ctx.fillStyle = crop.fruit;
      ctx.beginPath(); ctx.ellipse(x - 6 * s, baseY - 34 * s, 5 * s, 12 * s, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + 6 * s, baseY - 30 * s, 5 * s, 12 * s, -0.3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'startomato': {
      for (const [dx, dy] of [[-9, -30], [8, -36], [0, -24]]) {
        ctx.beginPath(); ctx.arc(x + dx * s, baseY + dy * s, 6.5 * s, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath(); ctx.arc(x - 9 * s, baseY - 30 * s, 2 * s, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'moonberry': {
      for (const [dx, dy, r] of [[-10, -28, 5], [9, -32, 5], [0, -38, 6], [-4, -24, 4], [11, -22, 4]]) {
        ctx.beginPath(); ctx.arc(x + dx * s, baseY + dy * s, r * s, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#e9d5ff';
      ctx.beginPath(); ctx.arc(x, baseY - 38 * s, 1.8 * s, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'dewlettuce': {
      ctx.fillStyle = crop.fruit;
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.55;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * 13 * s, baseY - 12 * s + Math.sin(a) * 8 * s, 9 * s, 5 * s, a, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'sunpetal': {
      ctx.fillStyle = crop.fruit;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * 11 * s, baseY - 34 * s + Math.sin(a) * 11 * s, 6 * s, 3.5 * s, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#8a5a2b';
      ctx.beginPath(); ctx.arc(x, baseY - 34 * s, 6 * s, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'frostturnip': {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath(); ctx.ellipse(x, baseY - 10 * s, 11 * s, 10 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = crop.leaf;
      for (const dx of [-8, 0, 8]) {
        ctx.beginPath(); ctx.ellipse(x + dx * s, baseY - 26 * s, 4 * s, 9 * s, dx * 0.05, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'snowpea': {
      ctx.fillStyle = crop.fruit;
      for (const [dx, dy, rot] of [[-9, -30, 0.5], [8, -36, -0.4], [0, -26, 0.1]]) {
        ctx.beginPath(); ctx.ellipse(x + dx * s, baseY + dy * s, 4 * s, 10 * s, rot, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    default: {
      ctx.beginPath(); ctx.arc(x, baseY - 30 * s, 8 * s, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawWeed(ctx, cx, baseY, s, t) {
  ctx.strokeStyle = '#3f7a2e';
  ctx.lineWidth = 2 * s;
  for (const dx of [-10, -3, 4, 11]) {
    const sway = Math.sin(t * 2 + dx) * 2;
    ctx.beginPath();
    ctx.moveTo(cx + dx * s, baseY);
    ctx.quadraticCurveTo(cx + dx * s + sway, baseY - 14 * s, cx + dx * s + sway * 2, baseY - 22 * s - Math.abs(dx));
    ctx.stroke();
  }
  text(ctx, '!', cx + 26 * s, baseY - 34 * s, 13, '#c0392b', 'center', '700');
}

// ---- the whole frame ----

export function drawFrame(ctx, state, ui, t) {
  const season = seasonOfDay(state.day);
  const pal = paletteFor(season);
  const Wd = W, Ht = H;

  // Sky / grass background.
  ctx.fillStyle = pal.grass;
  ctx.fillRect(0, 0, Wd, Ht);
  // Mown stripes on the lawn.
  ctx.fillStyle = pal.grassLight;
  for (let i = 0; i < 6; i++) {
    if (i % 2 === 0) ctx.fillRect(LAYOUT.garden.x, LAYOUT.garden.y + i * 132, LAYOUT.garden.w, 66);
  }
  // Grass speckles.
  ctx.fillStyle = pal.grassDark;
  for (let i = 0; i < 90; i++) {
    const gx = 240 + ((i * 97) % 760);
    const gy = 70 + ((i * 53) % 760);
    ctx.fillRect(gx, gy, 3, 2);
  }

  drawTopBar(ctx, state, pal, ui);
  drawLeftPanel(ctx, state, pal, ui);
  drawGarden(ctx, state, pal, ui, t);
  drawRightPanel(ctx, state, pal, ui);
  drawBottomBar(ctx, state, pal);

  // Particles and floating texts over the garden.
  drawFx(ctx, state, t);

  // Tool in hand: the watering can follows the cursor over the garden.
  if (ui.mouse && ui.mouse.inGarden && !state.summary && !state.shopOpen && !state.helpOpen) {
    drawHandTool(ctx, state, ui.mouse.x, ui.mouse.y, pal);
  }

  if (state.shopOpen) drawShop(ctx, state, pal, ui);
  if (state.summary) drawSummary(ctx, state, pal, ui);
  if (state.helpOpen) drawHelp(ctx, state, pal);
  if (state.paused) {
    ctx.fillStyle = 'rgba(20,20,30,0.45)';
    ctx.fillRect(0, 0, Wd, Ht);
    text(ctx, 'Paused — press P to keep gardening', Wd / 2, Ht / 2, 28, '#fff', 'center', '700');
  }
}

function panel(ctx, x, y, w, h, pal) {
  ctx.fillStyle = pal.panel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,20,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function sectionTitle(ctx, str, x, y, pal) {
  text(ctx, str.toUpperCase(), x, y, 12, pal.accent, 'left', '700');
}

function drawTopBar(ctx, state, pal, ui) {
  ctx.fillStyle = 'rgba(255,250,235,0.92)';
  ctx.fillRect(0, 0, W, 56);
  ctx.fillStyle = pal.wood;
  ctx.fillRect(0, 56, W, 3);

  // Moon glyph + title.
  ctx.fillStyle = '#f4c542';
  ctx.beginPath(); ctx.arc(30, 28, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff8e7';
  ctx.beginPath(); ctx.arc(35, 25, 11, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'Moonpetal Acres', 52, 36, 24, pal.ink, 'left', '700', 'Georgia, serif');

  // Coins.
  ctx.fillStyle = '#f4c542';
  ctx.beginPath(); ctx.arc(300, 28, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5a2b';
  text(ctx, '¢', 300, 32, 13, '#8a5a2b', 'center', '700');
  text(ctx, `${state.coins}`, 316, 36, 22, pal.ink, 'left', '700');

  // Day + season.
  const season = seasonOfDay(state.day);
  text(ctx, `Day ${state.day} · ${SEASONS[season]} ${dayOfSeason(state.day)}/7`, 430, 36, 18, pal.ink, 'left', '600');

  // Weather (short, so it never collides with the energy bar).
  const w = WEATHERS[state.weather];
  text(ctx, `${w.label} → ${WEATHERS[state.tomorrowWeather].label}`, 648, 36, 14, '#5a4632', 'left', '400');

  // Energy bar.
  text(ctx, 'Energy', 800, 24, 11, '#5a4632', 'left', '700');
  ctx.fillStyle = '#d8c9a8';
  roundRect(ctx, 800, 28, 120, 12, 6); ctx.fill();
  ctx.fillStyle = state.energy > 25 ? '#5da83c' : '#c0392b';
  const ew = 120 * (state.energy / ENERGY_PER_DAY);
  if (ew > 0) { roundRect(ctx, 800, 28, ew, 12, 6); ctx.fill(); }
  text(ctx, `${state.energy}`, 926, 39, 13, pal.ink, 'left', '700');

  // Buttons.
  const btns = [
    { id: 'shop', label: 'Shop', x: 952, w: 76 },
    { id: 'sleep', label: 'Sleep ▸', x: 1036, w: 84 },
    { id: 'help', label: '?', x: 1128, w: 34 },
    { id: 'sound', label: state.muted ? '✕' : '♪', x: 1170, w: 34 },
    { id: 'pause', label: 'II', x: 1212, w: 34 },
  ];
  for (const b of btns) {
    const hover = ui.hoverBtn === b.id;
    ctx.fillStyle = hover ? pal.accent : '#fff';
    roundRect(ctx, b.x, 12, b.w, 32, 8); ctx.fill();
    ctx.strokeStyle = pal.accent; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, 34, 15, hover ? '#fff' : pal.accent, 'center', '700');
  }
}

const TOOLS = [
  { id: 'can', name: 'Watering Can', key: 'W', blurb: 'Click a plot to water it' },
  { id: 'hand', name: 'Harvest Hand', key: 'E', blurb: 'Click a ripe crop to pick it' },
  { id: 'compost', name: 'Compost Scoop', key: 'C', blurb: 'Click a plot: +35 fertility, 5 coins' },
  { id: 'weed', name: 'Weed Puller', key: 'R', blurb: 'Click a weed to pull it out' },
];

function drawLeftPanel(ctx, state, pal, ui) {
  const x = 8, w = 216;
  panel(ctx, x, 64, w, 776, pal);

  // Tools.
  sectionTitle(ctx, 'Tools', x + 12, 84, pal);
  TOOLS.forEach((tool, i) => {
    const y = 92 + i * 30;
    const sel = state.tool === tool.id;
    ctx.fillStyle = sel ? pal.accent : 'rgba(0,0,0,0.05)';
    roundRect(ctx, x + 8, y, w - 16, 26, 7); ctx.fill();
    text(ctx, tool.key, x + 18, y + 18, 11, sel ? '#fff' : pal.accent, 'left', '700');
    text(ctx, tool.name, x + 36, y + 18, 13, sel ? '#fff' : pal.ink, 'left', sel ? '700' : '400');
  });

  // Seed pouch.
  sectionTitle(ctx, 'Seed Pouch — click to plant', x + 12, 232, pal);
  CROPS.forEach((crop, i) => {
    const y = 240 + i * 38;
    const sel = state.selectedSeed === crop.id;
    const owned = state.seeds[crop.id] || 0;
    const season = seasonOfDay(state.day);
    const fav = season === crop.fav;
    ctx.fillStyle = sel ? '#ffe9a8' : 'rgba(0,0,0,0.03)';
    roundRect(ctx, x + 8, y, w - 16, 34, 7); ctx.fill();
    if (sel) { ctx.strokeStyle = pal.accent; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.fillStyle = crop.fruit;
    ctx.beginPath(); ctx.arc(x + 24, y + 17, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = crop.leaf;
    ctx.beginPath(); ctx.ellipse(x + 24, y + 8, 5, 3, -0.4, 0, Math.PI * 2); ctx.fill();
    text(ctx, crop.name, x + 38, y + 15, 13, pal.ink, 'left', sel ? '700' : '400');
    text(ctx, `${crop.days}d · ${crop.sell}¢`, x + 38, y + 29, 11, '#7a6a55', 'left', '400');
    text(ctx, `×${owned}`, x + 158, y + 15, 14, owned > 0 ? pal.ink : '#c0392b', 'left', '700');
    text(ctx, `${crop.seedCost}¢`, x + 158, y + 29, 11, '#7a6a55', 'left', '400');
    if (fav) text(ctx, '★', x + 196, y + 18, 13, '#f2a007', 'left', '700');
  });

  // Harvest basket.
  const by = 556;
  sectionTitle(ctx, 'Harvest Basket', x + 12, by, pal);
  const { total, count } = basketValue(state);
  let hy = by + 10;
  const items = Object.entries(state.harvest).filter(([, n]) => n > 0);
  if (items.length === 0) {
    text(ctx, 'Nothing picked yet —', x + 12, hy + 14, 12, '#7a6a55', 'left', '400');
    text(ctx, 'ripe crops are ready to sell.', x + 12, hy + 30, 12, '#7a6a55', 'left', '400');
  } else {
    for (const [id, n] of items.slice(0, 4)) {
      const crop = cropById(id);
      ctx.fillStyle = crop.fruit;
      ctx.beginPath(); ctx.arc(x + 20, hy + 8, 6, 0, Math.PI * 2); ctx.fill();
      text(ctx, `${crop.name} ×${n}`, x + 32, hy + 13, 13, pal.ink, 'left', '400');
      text(ctx, `${n * crop.sell}¢`, x + 180, hy + 13, 13, pal.ink, 'right', '700');
      hy += 20;
    }
    if (items.length > 4) text(ctx, `+${items.length - 4} more…`, x + 12, hy + 13, 12, '#7a6a55', 'left', '400');
  }
  const sellY = 700;
  const canSell = count > 0;
  ctx.fillStyle = canSell ? '#5da83c' : '#c9bfa8';
  roundRect(ctx, x + 8, sellY, w - 16, 32, 8); ctx.fill();
  text(ctx, canSell ? `Sell all — ${total}¢ (${count})` : 'Sell all', x + w / 2, sellY + 21, 14, '#fff', 'center', '700');

  // Log, truncated to the panel width.
  sectionTitle(ctx, 'Garden Notes', x + 12, 758, pal);
  state.log.slice(0, 3).forEach((line, i) => {
    const short = line.length > 32 ? line.slice(0, 31) + '…' : line;
    text(ctx, short, x + 12, 776 + i * 17, 11, '#6a5a45', 'left', '400');
  });
}

function drawGarden(ctx, state, pal, ui, t) {
  const { garden } = LAYOUT;
  // Garden label.
  text(ctx, 'The Beds — click a plot with your tool', garden.x + 8, garden.y + 14, 13, pal.ink, 'left', '600');

  // Beds.
  for (let row = 0; row < BED_ROWS; row++) {
    const bedY = LAYOUT.bed.y + row * (LAYOUT.bed.bedH + LAYOUT.bed.gapY);
    ctx.fillStyle = pal.wood;
    roundRect(ctx, LAYOUT.bed.x, bedY, LAYOUT.bed.w, LAYOUT.bed.bedH, 12); ctx.fill();
    ctx.fillStyle = pal.woodDark;
    roundRect(ctx, LAYOUT.bed.x + 4, bedY + 4, LAYOUT.bed.w - 8, LAYOUT.bed.bedH - 8, 9); ctx.fill();
    // Bed label.
    text(ctx, `Bed ${row + 1}`, LAYOUT.bed.x + 12, bedY + 12, 10, 'rgba(255,255,255,0.55)', 'left', '700');
  }

  // Plots.
  for (let i = 0; i < PLOT_COUNT; i++) {
    const plot = state.plots[i];
    const r = plotRect(i);
    const hover = state.hoverPlot === i;
    // Soil: darker when wet, paler when spent.
    const wet = plot.moisture / 100;
    const soilBase = plot.fertility < 30 ? '#8a6a4a' : '#6b4a2f';
    ctx.fillStyle = soilBase;
    roundRect(ctx, r.x, r.y, r.w, r.h, 8); ctx.fill();
    ctx.fillStyle = `rgba(40,90,160,${(wet * 0.35).toFixed(2)})`;
    roundRect(ctx, r.x, r.y, r.w, r.h, 8); ctx.fill();
    // Furrows.
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 1;
    for (let fy = r.y + 22; fy < r.y + r.h - 8; fy += 22) {
      ctx.beginPath(); ctx.moveTo(r.x + 8, fy); ctx.lineTo(r.x + r.w - 8, fy); ctx.stroke();
    }
    if (hover) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.5;
      roundRect(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2, 9); ctx.stroke();
    }
    const cx = r.x + r.w / 2;
    const baseY = r.y + r.h - 22;
    if (plot.dead) {
      ctx.strokeStyle = '#8a7a68';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 6, baseY); ctx.lineTo(cx + 4, baseY - 26); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 8, baseY); ctx.lineTo(cx - 2, baseY - 20); ctx.stroke();
      text(ctx, 'withered', cx, r.y + 16, 10, '#d8cfc0', 'center', '700');
    } else if (plot.crop) {
      const crop = cropById(plot.crop);
      const stage = growthStage(crop, plot.age);
      drawCrop(ctx, crop, stage, cx, baseY, 1.3, t);
      if (isMature(crop, plot.age)) {
        // Ripe glow + bobbing marker.
        const bob = Math.sin(t * 3 + i) * 2;
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath(); ctx.arc(cx + 34, r.y + 18 + bob, 9, 0, Math.PI * 2); ctx.fill();
        text(ctx, '✓', cx + 34, r.y + 22 + bob, 11, '#3d2b1a', 'center', '700');
      } else {
        // Growth dots.
        const p = Math.min(1, plot.age / crop.days);
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillRect(r.x + 10, r.y + 12, 40, 4);
        ctx.fillStyle = '#5da83c';
        ctx.fillRect(r.x + 10, r.y + 12, 40 * p, 4);
      }
      // Thirsty flag: a drawn droplet, never an emoji.
      if (plot.moisture < 20) {
        ctx.fillStyle = '#e8a13a';
        ctx.beginPath(); ctx.arc(cx - 34, r.y + 18, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#5aa8e8';
        ctx.beginPath(); ctx.arc(cx - 34, r.y + 20, 4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx - 38, r.y + 19); ctx.lineTo(cx - 34, r.y + 12); ctx.lineTo(cx - 30, r.y + 19); ctx.closePath(); ctx.fill();
      }
    } else {
      // Empty bed: a faint seed hint.
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(cx, baseY - 8, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx - 12, baseY - 4, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 12, baseY - 4, 3, 0, Math.PI * 2); ctx.fill();
    }
    if (plot.weed) drawWeed(ctx, cx, baseY, 1, t);
    // Moisture strip at the plot's foot.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(r.x + 8, r.y + r.h - 10, r.w - 16, 4);
    ctx.fillStyle = moistureColor(plot.moisture);
    ctx.fillRect(r.x + 8, r.y + r.h - 10, (r.w - 16) * (plot.moisture / 100), 4);
  }

  // Bees and drifting petals over the garden.
  drawCritters(ctx, state, pal, t);
}

function drawCritters(ctx, state, pal, t) {
  const season = seasonOfDay(state.day);
  // Two bees looping over the beds.
  for (let b = 0; b < 2; b++) {
    const bx = 300 + ((t * 28 + b * 340) % 680);
    const by = 130 + Math.sin(t * 2.2 + b * 2.4) * 26 + b * 180;
    ctx.fillStyle = '#f4c542';
    ctx.beginPath(); ctx.arc(bx, by, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.ellipse(bx - 3, by - 5, 4, 2.5, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(bx + 3, by - 5, 4, 2.5, 0.6, 0, Math.PI * 2); ctx.fill();
  }
  // Petals in Spring, leaves in Autumn, snow in Winter.
  const drift = season === 0 ? '#ffb7d5' : season === 2 ? '#e8873a' : season === 3 ? '#ffffff' : '#fff3a0';
  for (let p = 0; p < 10; p++) {
    const px = 260 + ((p * 173 + t * 12) % 740);
    const py = 90 + ((p * 89 + t * 22) % 720);
    ctx.fillStyle = drift;
    ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.ellipse(px, py, 4, 2.5, Math.sin(t + p) * 0.8, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawRightPanel(ctx, state, pal, ui) {
  const x = LAYOUT.right.x + 8, w = LAYOUT.right.w - 16;
  panel(ctx, x, 64, w, 776, pal);

  // Season calendar: 4 rows × 7 days. Cells are small so all 7 fit in the panel.
  sectionTitle(ctx, 'Season Calendar', x + 12, 84, pal);
  const cells = calendarCells(state.day);
  const cw = 20, ch = 22, gap = 2;
  const calX = x + 14;
  let calY = 92;
  for (let s = 0; s < 4; s++) {
    text(ctx, SEASONS[s], calX, calY + 14, 11, pal.ink, 'left', '700');
    for (let d = 0; d < DAYS_PER_SEASON; d++) {
      const cell = cells[s * DAYS_PER_SEASON + d];
      const cx = calX + 58 + d * (cw + gap);
      const cy = calY;
      const seasonPal = paletteFor(s);
      ctx.fillStyle = cell.past ? 'rgba(0,0,0,0.10)' : seasonPal.grass;
      roundRect(ctx, cx, cy, cw, ch, 5); ctx.fill();
      if (cell.current) {
        ctx.strokeStyle = '#f2a007'; ctx.lineWidth = 2.5;
        roundRect(ctx, cx - 1, cy - 1, cw + 2, ch + 2, 6); ctx.stroke();
      }
      text(ctx, `${cell.seasonDay}`, cx + cw / 2, cy + 15, 11, cell.past ? '#8a7a68' : '#fff', 'center', '700');
    }
    // Favourite crop of the season.
    const fav = CROPS.find((c) => c.fav === s);
    ctx.fillStyle = fav.fruit;
    ctx.beginPath(); ctx.arc(calX + 58 + 7 * (cw + gap) + 4, calY + 11, 5, 0, Math.PI * 2); ctx.fill();
    calY += 30;
  }
  text(ctx, '★ = season favourite', x + 12, calY + 8, 11, '#7a6a55', 'left', '400');

  // Weather card, wrapped to the panel width.
  const wy = 236;
  sectionTitle(ctx, 'Today & Tomorrow', x + 12, wy, pal);
  const wx = WEATHERS[state.weather];
  wrapText(ctx, `${wx.label} — ${wx.blurb}`, x + 12, wy + 20, w - 24, 12, pal.ink, 16);
  text(ctx, `Tomorrow: ${WEATHERS[state.tomorrowWeather].label}`, x + 12, wy + 54, 12, '#7a6a55', 'left', '400');

  // Selected tile info.
  const iy = 314;
  sectionTitle(ctx, 'Plot Inspector', x + 12, iy, pal);
  const plot = state.hoverPlot >= 0 ? state.plots[state.hoverPlot] : null;
  if (!plot) {
    text(ctx, 'Hover a bed to inspect it.', x + 12, iy + 22, 12, '#7a6a55', 'left', '400');
    text(ctx, 'Ripe crops glow gold —', x + 12, iy + 40, 12, '#7a6a55', 'left', '400');
    text(ctx, 'click with the Harvest Hand.', x + 12, iy + 56, 12, '#7a6a55', 'left', '400');
  } else if (plot.dead) {
    text(ctx, 'Withered plant', x + 12, iy + 22, 14, '#a0522d', 'left', '700');
    text(ctx, 'It could not take the season.', x + 12, iy + 42, 12, '#7a6a55', 'left', '400');
    text(ctx, 'Click with any tool to clear it.', x + 12, iy + 58, 12, '#7a6a55', 'left', '400');
  } else if (plot.crop) {
    const crop = cropById(plot.crop);
    const stage = growthStage(crop, plot.age);
    const mature = isMature(crop, plot.age);
    text(ctx, crop.name, x + 12, iy + 22, 15, pal.ink, 'left', '700');
    text(ctx, mature ? 'Ripe — ready to pick!' : `Stage: ${['Seed', 'Sprout', 'Growing', 'Mature'][stage]} · ${Math.max(0, Math.ceil(crop.days - plot.age))} day(s) left`, x + 12, iy + 40, 12, mature ? '#5da83c' : '#7a6a55', 'left', '400');
    // Growth bar.
    bar(ctx, x + 12, iy + 52, w - 24, 8, Math.min(1, plot.age / crop.days), '#5da83c');
    text(ctx, 'Growth', x + 12, iy + 72, 11, '#7a6a55', 'left', '400');
    bar(ctx, x + 12, iy + 80, w - 24, 8, plot.moisture / 100, moistureColor(plot.moisture));
    text(ctx, `Water — ${moistureLabel(plot.moisture)}`, x + 12, iy + 100, 11, '#7a6a55', 'left', '400');
    bar(ctx, x + 12, iy + 108, w - 24, 8, plot.fertility / 100, fertilityColor(plot.fertility));
    text(ctx, `Soil — ${fertilityLabel(plot.fertility)}`, x + 12, iy + 128, 11, '#7a6a55', 'left', '400');
    wrapText(ctx, crop.blurb, x + 12, iy + 148, w - 24, 12, pal.ink, 15);
    if (plot.weed) text(ctx, 'Weeds are choking this bed!', x + 12, iy + 182, 12, '#c0392b', 'left', '700');
  } else {
    text(ctx, 'Empty bed', x + 12, iy + 22, 14, pal.ink, 'left', '700');
    text(ctx, `Soil — ${fertilityLabel(plot.fertility)}`, x + 12, iy + 42, 12, '#7a6a55', 'left', '400');
    bar(ctx, x + 12, iy + 52, w - 24, 8, plot.fertility / 100, fertilityColor(plot.fertility));
    text(ctx, 'Pick a seed on the left,', x + 12, iy + 74, 12, '#7a6a55', 'left', '400');
    text(ctx, 'then click here to plant.', x + 12, iy + 90, 12, '#7a6a55', 'left', '400');
    if (plot.weed) text(ctx, 'Weeds here — pull them first.', x + 12, iy + 110, 12, '#c0392b', 'left', '700');
  }

  // Goals.
  const gy = 500;
  sectionTitle(ctx, 'Keeper’s Goals', x + 12, gy, pal);
  goalLines(state).forEach((g, i) => {
    const yy = gy + 14 + i * 24;
    ctx.fillStyle = g.done ? '#5da83c' : '#d8c9a8';
    ctx.beginPath(); ctx.arc(x + 20, yy + 4, 7, 0, Math.PI * 2); ctx.fill();
    if (g.done) text(ctx, '✓', x + 20, yy + 8, 10, '#fff', 'center', '700');
    text(ctx, g.text, x + 32, yy + 8, 12, g.done ? '#8a7a68' : pal.ink, 'left', '400');
    text(ctx, `+${g.reward}¢`, x + w - 4, yy + 8, 11, '#7a6a55', 'right', '700');
  });

  // Controls.
  const cy = 620;
  sectionTitle(ctx, 'Controls', x + 12, cy, pal);
  const controls = [
    '1–8  select a seed',
    'W / E / C / R  tools',
    'Click  plant · water · pick',
    'Enter  sleep & end the day',
    'P  pause · H  help · M  sound',
  ];
  controls.forEach((c, i) => text(ctx, c, x + 12, cy + 20 + i * 17, 12, '#6a5a45', 'left', '400'));

  // Season tip.
  const season = seasonOfDay(state.day);
  const fav = CROPS.filter((c) => c.fav === season);
  text(ctx, `${SEASONS[season]} loves:`, x + 12, 740, 12, pal.accent, 'left', '700');
  text(ctx, fav.map((c) => c.name).join(' · '), x + 12, 758, 12, pal.ink, 'left', '400');
}

function bar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = color;
    roundRect(ctx, x, y, Math.max(h, w * frac), h, h / 2); ctx.fill();
  }
}

function drawBottomBar(ctx, state, pal) {
  const { bottom, garden } = LAYOUT;
  ctx.fillStyle = 'rgba(255,250,235,0.92)';
  ctx.fillRect(garden.x, bottom.y, garden.w, bottom.h);
  ctx.fillStyle = pal.wood;
  ctx.fillRect(garden.x, bottom.y, garden.w, 3);
  const msg = state.message || 'Pick a seed, then click an empty bed to plant it. Water daily — thirsty crops do not grow.';
  text(ctx, msg, garden.x + 12, bottom.y + 22, 14, pal.ink, 'left', '400');
  const { growing, ripe, thirsty } = plotSummary(state);
  text(ctx, `${growing} growing · ${ripe} ripe${thirsty ? ` · ${thirsty} thirsty` : ''}`, garden.x + garden.w - 12, bottom.y + 22, 13, '#5a4632', 'right', '700');
}

function drawFx(ctx, state, t) {
  for (const p of state.particles) {
    const a = 1 - p.t / p.life;
    const cx = LAYOUT.bed.x + 14 + (p.x + 0.5) * (LAYOUT.bed.plotW + LAYOUT.bed.gapX);
    const cy = LAYOUT.bed.y + 13 + (p.y + 0.5) * (LAYOUT.bed.bedH + LAYOUT.bed.gapY);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(cx + p.x * 8, cy + p.y * 8, p.size, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (const f of state.floats) {
    const a = 1 - f.t / f.life;
    const c = plotCenter(f.index);
    ctx.globalAlpha = a;
    text(ctx, f.text, c.x, c.y - 40 - f.t * 30, 15, '#fff', 'center', '700');
    ctx.globalAlpha = 1;
  }
}

// The tool in the keeper's hand, following the cursor over the garden.
function drawHandTool(ctx, state, mx, my, pal) {
  ctx.save();
  ctx.translate(mx, my);
  if (state.tool === 'can') {
    // Watering can: body, spout, handle, falling drops.
    ctx.fillStyle = '#5b8fd9';
    roundRect(ctx, -14, -8, 26, 18, 5); ctx.fill();
    ctx.fillStyle = '#3d6fb0';
    ctx.beginPath(); ctx.moveTo(10, -2); ctx.lineTo(26, 6); ctx.lineTo(26, 10); ctx.lineTo(10, 6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3d6fb0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(-14, 1, 8, Math.PI * 0.6, Math.PI * 1.5); ctx.stroke();
    ctx.fillStyle = '#7db8f0';
    for (let i = 0; i < 3; i++) {
      const dy = ((Date.now() / 90 + i * 9) % 22);
      ctx.beginPath(); ctx.arc(28 + i * 4, 12 + dy, 2, 0, Math.PI * 2); ctx.fill();
    }
  } else if (state.tool === 'hand') {
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8a13a';
    ctx.beginPath(); ctx.arc(10, -8, 4, 0, Math.PI * 2); ctx.fill();
  } else if (state.tool === 'compost') {
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath(); ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5da83c';
    ctx.beginPath(); ctx.arc(-4, -4, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4, -2, 3, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = '#3f7a2e'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-8, 8); ctx.lineTo(8, -10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, 8); ctx.lineTo(-8, -10); ctx.stroke();
  }
  ctx.restore();
}

// ---- modals ----

function dim(ctx) {
  ctx.fillStyle = 'rgba(30,25,15,0.55)';
  ctx.fillRect(0, 0, W, H);
}

function drawShop(ctx, state, pal, ui) {
  dim(ctx);
  const x = 290, y = 90, w = 700, h = 660;
  panel(ctx, x, y, w, h, pal);
  text(ctx, 'Seed Shop', x + 24, y + 40, 26, pal.ink, 'left', '700', 'Georgia, serif');
  text(ctx, `Your coins: ${state.coins}¢`, x + w - 24, y + 38, 16, pal.ink, 'right', '700');
  text(ctx, 'Seeds for this season are marked ★. Out-of-season seeds cannot be planted yet.', x + 24, y + 64, 13, '#7a6a55', 'left', '400');

  const lines = shopLines(state);
  lines.forEach((line, i) => {
    const ry = y + 84 + i * 56;
    const { crop } = line;
    ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.03)' : 'rgba(0,0,0,0)';
    roundRect(ctx, x + 16, ry, w - 32, 50, 8); ctx.fill();
    ctx.fillStyle = crop.fruit;
    ctx.beginPath(); ctx.arc(x + 40, ry + 25, 11, 0, Math.PI * 2); ctx.fill();
    text(ctx, crop.name, x + 60, ry + 21, 15, pal.ink, 'left', '700');
    text(ctx, `${crop.days} days · yields ${crop.yield} · sells ${crop.sell}¢ · ${line.profitPerDay}¢/day`, x + 60, ry + 40, 12, '#7a6a55', 'left', '400');
    text(ctx, line.tag, x + 330, ry + 21, 12, line.fav ? '#f2a007' : line.inSeason ? '#5da83c' : '#c0392b', 'left', '700');
    text(ctx, `Owned ×${line.owned}`, x + 330, ry + 40, 12, '#7a6a55', 'left', '400');
    // Buy button.
    const afford = state.coins >= crop.seedCost;
    ctx.fillStyle = afford ? '#5da83c' : '#c9bfa8';
    roundRect(ctx, x + w - 116, ry + 9, 92, 32, 8); ctx.fill();
    text(ctx, `Buy ${crop.seedCost}¢`, x + w - 70, ry + 30, 13, '#fff', 'center', '700');
  });

  // Can upgrade row.
  const uy = y + 84 + 8 * 56 + 6;
  text(ctx, 'Tools', x + 24, uy + 16, 15, pal.ink, 'left', '700');
  text(ctx, state.canLevel >= 2 ? 'Wide-spout can — owned. One pour waters a whole patch.' : 'Wide-spout can — one pour waters a whole patch of beds.', x + 24, uy + 36, 13, '#7a6a55', 'left', '400');
  if (state.canLevel < 2) {
    ctx.fillStyle = state.coins >= CAN_UPGRADE_COST ? '#5b8fd9' : '#c9bfa8';
    roundRect(ctx, x + w - 116, uy + 8, 92, 32, 8); ctx.fill();
    text(ctx, `Buy ${CAN_UPGRADE_COST}¢`, x + w - 70, uy + 29, 13, '#fff', 'center', '700');
  }
  // Close button.
  ctx.fillStyle = pal.accent;
  roundRect(ctx, x + w - 116, y + h - 48, 92, 32, 8); ctx.fill();
  text(ctx, 'Close', x + w - 70, y + h - 27, 14, '#fff', 'center', '700');
}

function drawSummary(ctx, state, pal, ui) {
  dim(ctx);
  const s = state.summary;
  const x = 390, y = 200, w = 500, h = 420;
  panel(ctx, x, y, w, h, pal);
  text(ctx, `Day ${s.day} — done`, x + 28, y + 44, 26, pal.ink, 'left', '700', 'Georgia, serif');
  const rows = [
    ['Planted', `${s.planted} seed(s)`],
    ['Watered', `${s.watered} plot(s)`],
    ['Harvested', `${s.harvested} crop(s)`],
    ['Sold', `${s.sold} produce`],
    ['Earned today', `${s.earned}¢`],
    ['Weather', `${WEATHERS[s.weather].label}`],
    ['Coins now', `${s.coins}¢`],
  ];
  rows.forEach(([k, v], i) => {
    const ry = y + 74 + i * 30;
    text(ctx, k, x + 28, ry, 15, '#7a6a55', 'left', '400');
    text(ctx, v, x + w - 28, ry, 15, pal.ink, 'right', '700');
  });
  let noteY = y + 74 + 7 * 30 + 8;
  if (s.seasonChanged) {
    text(ctx, `A new season begins — ${SEASONS[s.nextSeason]}!`, x + 28, noteY, 15, pal.accent, 'left', '700');
    noteY += 24;
    if (s.withered > 0) text(ctx, `${s.withered} out-of-season crop(s) withered. Clear them to replant.`, x + 28, noteY, 13, '#a0522d', 'left', '400');
  } else {
    text(ctx, 'The garden rests. Tomorrow it grows again.', x + 28, noteY, 14, '#7a6a55', 'left', '400');
  }
  ctx.fillStyle = '#5da83c';
  roundRect(ctx, x + w / 2 - 90, y + h - 58, 180, 40, 10); ctx.fill();
  text(ctx, `Begin Day ${s.day + 1} ▸`, x + w / 2, y + h - 31, 16, '#fff', 'center', '700');
}

function drawHelp(ctx, state, pal) {
  dim(ctx);
  const x = 320, y = 140, w = 640, h = 560;
  panel(ctx, x, y, w, h, pal);
  text(ctx, 'How to keep Moonpetal Acres', x + 28, y + 44, 26, pal.ink, 'left', '700', 'Georgia, serif');
  const lines = [
    '1. Pick a seed from the Seed Pouch (keys 1–8), then click an empty bed to plant it.',
    '2. Water with the can (W). Crops only grow while the soil is moist.',
    '3. Watch the Plot Inspector: growth, water and soil all matter.',
    '4. Ripe crops glow gold — pick them with the Harvest Hand (E).',
    '5. Sell the harvest (left panel) and buy more seeds in the Shop.',
    '6. Compost (C) feeds tired soil; pull weeds (R) before they choke a bed.',
    '7. Each season loves different crops — check the calendar before you plant.',
    '8. Regrow crops (Moonberry, Snow Pea, Star Tomato) fruit again after picking.',
    '9. Sleep (Enter) to end the day: the garden grows, the weather turns,',
    '    and the season may change. Out-of-season crops wither — clear them.',
    '10. Finish the Keeper’s Goals for bonus coins. Energy refills each morning.',
  ];
  lines.forEach((l, i) => text(ctx, l, x + 28, y + 84 + i * 26, 14, pal.ink, 'left', '400'));
  text(ctx, 'Press H or click anywhere to close.', x + 28, y + h - 28, 13, '#7a6a55', 'left', '400');
}

// ---- hit testing (input.js asks: what is under this point?) ----

export function hitAt(px, py, state) {
  // Modals first.
  if (state.summary) {
    const x = 390, y = 200, w = 500, h = 420;
    if (px >= x + w / 2 - 90 && px <= x + w / 2 + 90 && py >= y + h - 58 && py <= y + h - 18) return { kind: 'summary-ok' };
    return { kind: 'modal' };
  }
  if (state.shopOpen) {
    const x = 290, y = 90, w = 700, h = 660;
    for (let i = 0; i < 8; i++) {
      const ry = y + 84 + i * 56;
      if (px >= x + w - 116 && px <= x + w - 24 && py >= ry + 9 && py <= ry + 41) {
        return { kind: 'shop-buy', id: CROPS[i].id };
      }
    }
    const uy = y + 84 + 8 * 56 + 6;
    if (state.canLevel < 2 && px >= x + w - 116 && px <= x + w - 24 && py >= uy + 8 && py <= uy + 40) {
      return { kind: 'shop-can' };
    }
    if (px >= x + w - 116 && px <= x + w - 24 && py >= y + h - 48 && py <= y + h - 16) return { kind: 'shop-close' };
    if (px >= x && px <= x + w && py >= y && py <= y + h) return { kind: 'modal' };
    return { kind: 'shop-close' };
  }
  if (state.helpOpen) return { kind: 'help-close' };

  // Top bar buttons.
  const btns = [
    { id: 'shop', x: 952, w: 76 }, { id: 'sleep', x: 1036, w: 84 },
    { id: 'help', x: 1128, w: 34 }, { id: 'sound', x: 1170, w: 34 }, { id: 'pause', x: 1212, w: 34 },
  ];
  for (const b of btns) {
    if (px >= b.x && px <= b.x + b.w && py >= 12 && py <= 44) return { kind: 'button', id: b.id };
  }

  // Left panel: tools, seeds, sell.
  const lx = 8, lw = 216;
  if (px >= lx && px <= lx + lw && py >= 64 && py <= 840) {
    for (let i = 0; i < TOOLS.length; i++) {
      const ty = 92 + i * 30;
      if (py >= ty && py <= ty + 26) return { kind: 'tool', tool: TOOLS[i].id };
    }
    for (let i = 0; i < 8; i++) {
      const sy = 240 + i * 38;
      if (py >= sy && py <= sy + 34) return { kind: 'seed', id: CROPS[i].id };
    }
    if (py >= 700 && py <= 732) return { kind: 'sell' };
    return { kind: 'panel' };
  }

  // Garden plots.
  if (px >= LAYOUT.garden.x && px <= LAYOUT.garden.x + LAYOUT.garden.w &&
      py >= LAYOUT.garden.y && py <= LAYOUT.garden.y + LAYOUT.garden.h) {
    for (let i = 0; i < PLOT_COUNT; i++) {
      const r = plotRect(i);
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return { kind: 'plot', index: i };
    }
    return { kind: 'garden' };
  }
  return { kind: 'none' };
}
