// Layered parallax backdrop drawn in screen space: sky, sun, clouds, skyline, hills, houses, bushes.
// Everything is procedural (seeded by cell index) so it costs no download and never repeats visibly.

import type { LevelDef } from '../world/level-types';

export type Theme = LevelDef['theme'];

interface Palette {
  sky: [string, string, string];
  sun: string | null;
  sunGlow: string;
  cloud: string;
  far: string;
  farWin: string;
  hill: string;
  hillTree: string;
  house: string[];
  roof: string[];
  trunk: string;
  tree: string;
  bush: string;
  outline: string;
  haze: string;
}

const PALETTES: Record<Theme, Palette> = {
  day: {
    sky: ['#4ea9e6', '#8fd0f3', '#d8f2fb'],
    sun: '#fff3b0', sunGlow: 'rgba(255,240,170,0.35)',
    cloud: '#ffffff',
    far: '#a6c9df', farWin: '#c4dcea',
    hill: '#93c98a', hillTree: '#7cb877',
    house: ['#f3e2c7', '#e7c9a4', '#d8e4ee', '#f1d5d0', '#e2ebd3'],
    roof: ['#c0584a', '#6d7fa3', '#8a6a55', '#4f8a7a'],
    trunk: '#7a5236', tree: '#5fae5a', bush: '#4f9c4c',
    outline: '#2b2420',
    haze: 'rgba(216,242,251,0.28)',
  },
  sunset: {
    sky: ['#4c62b0', '#e98f78', '#ffd99c'],
    sun: '#ffe2a0', sunGlow: 'rgba(255,190,120,0.45)',
    cloud: '#ffd6c2',
    far: '#b98290', farWin: '#e4b1a6',
    hill: '#a88a7a', hillTree: '#957a6c',
    house: ['#e8c1a8', '#d9a98f', '#c9a7b0', '#e3b99b'],
    roof: ['#8e4b4b', '#5b5778', '#73524a'],
    trunk: '#5e3f2f', tree: '#6f8a55', bush: '#5d7a48',
    outline: '#2b2025',
    haze: 'rgba(255,217,156,0.25)',
  },
  overcast: {
    sky: ['#7f97aa', '#a9bac7', '#d5dee4'],
    sun: null, sunGlow: 'rgba(255,255,255,0)',
    cloud: '#eef2f5',
    far: '#9aa9b5', farWin: '#b4c0c9',
    hill: '#8ea392', hillTree: '#7d9483',
    house: ['#c9c3b8', '#b8b3ab', '#a9b3ba'],
    roof: ['#6b5a52', '#56606b', '#7a6a5a'],
    trunk: '#5a4636', tree: '#6a8a64', bush: '#5a7a55',
    outline: '#25262a',
    haze: 'rgba(213,222,228,0.3)',
  },
};
