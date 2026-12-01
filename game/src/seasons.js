// seasons.js — the 4-season calendar, the weather, and the palettes they paint.
// One year is 28 days: 7 days per season. The calendar is the game's clock.

import { SEASONS } from './crops.js';

export { SEASONS };

export const DAYS_PER_SEASON = 7;
export const SEASON_COUNT = 4;
export const DAYS_PER_YEAR = DAYS_PER_SEASON * SEASON_COUNT;

export function seasonOfDay(day) {
  return Math.floor(((day - 1) % DAYS_PER_YEAR) / DAYS_PER_SEASON);
}

export function dayOfSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

export function seasonName(day) {
  return SEASONS[seasonOfDay(day)];
}

export function yearOfDay(day) {
  return Math.floor((day - 1) / DAYS_PER_YEAR) + 1;
}

// Weather types and what they do to the garden.
export const WEATHERS = {
  sunny:  { label: 'Sunny',  icon: 'sun',   drain: 26, growth: 1.0,  blurb: 'Bright and warm. Soil dries fast — water early.' },
  rain:   { label: 'Rain',   icon: 'rain',  drain: -30, growth: 1.0,  blurb: 'Rain soaks every bed. No watering needed today.' },
  cloudy: { label: 'Cloudy', icon: 'cloud', drain: 14, growth: 0.9,  blurb: 'Soft grey light. Moisture holds a little longer.' },
  windy:  { label: 'Windy',  icon: 'wind',  drain: 34, growth: 0.95, blurb: 'A drying wind. Thirsty beds, quick work.' },
};

export const WEATHER_KEYS = Object.keys(WEATHERS);

// Roll tomorrow's weather. Rain is rarer in Summer, common in Winter.
export function rollWeather(rng, seasonIndex) {
  const r = rng();
  if (seasonIndex === 3) { // Winter: more rain, some sun
    if (r < 0.34) return 'rain';
    if (r < 0.55) return 'cloudy';
    if (r < 0.8) return 'sunny';
    return 'windy';
  }
  if (seasonIndex === 1) { // Summer: mostly sun, rare rain
    if (r < 0.62) return 'sunny';
    if (r < 0.78) return 'windy';
    if (r < 0.9) return 'cloudy';
    return 'rain';
  }
  if (r < 0.45) return 'sunny';
  if (r < 0.62) return 'rain';
  if (r < 0.82) return 'cloudy';
  return 'windy';
}

// One palette per season: grass, path, bed wood, sky tint, accent.
export const SEASON_PALETTES = [
  { // Spring
    grass: '#8fc96a', grassDark: '#7ab856', grassLight: '#a5d983',
    path: '#d9c49a', wood: '#8a5a2b', woodDark: '#6e451f',
    sky: '#bfe3f0', panel: '#fff8e7', ink: '#3d2b1a', accent: '#e86a92',
    leaf: '#5da83c', bloom: '#ffb7d5',
  },
  { // Summer
    grass: '#6fb84e', grassDark: '#5da43f', grassLight: '#86cc62',
    path: '#e0c48f', wood: '#7d4f24', woodDark: '#633d1b',
    sky: '#a8dcf5', panel: '#fff6d8', ink: '#33270f', accent: '#f2a007',
    leaf: '#3f8f3a', bloom: '#ffd23e',
  },
  { // Autumn
    grass: '#b59a4e', grassDark: '#a3873f', grassLight: '#c8ad63',
    path: '#cbb27f', wood: '#6e4423', woodDark: '#57331a',
    sky: '#e8c9a0', panel: '#fdf0d5', ink: '#3a2410', accent: '#d95d1e',
    leaf: '#c97b2d', bloom: '#ff9e4a',
  },
  { // Winter
    grass: '#a8c4b8', grassDark: '#93b3a6', grassLight: '#c2d6cc',
    path: '#d8d2c4', wood: '#5f4630', woodDark: '#4a3624',
    sky: '#cfdce8', panel: '#f2f6fa', ink: '#22303a', accent: '#5b8fd9',
    leaf: '#5b8a7a', bloom: '#cfe8ff',
  },
];

export function paletteFor(seasonIndex) {
  return SEASON_PALETTES[seasonIndex];
}

// Calendar model: 28 cells, one per day of the year, for the right-hand panel.
export function calendarCells(currentDay) {
  const cells = [];
  for (let d = 1; d <= DAYS_PER_YEAR; d++) {
    cells.push({
      day: d,
      season: seasonOfDay(d),
      seasonDay: dayOfSeason(d),
      current: d === currentDay,
      past: d < currentDay,
    });
  }
  return cells;
}
