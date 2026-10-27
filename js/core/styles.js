// Unlockable looks: bottle shapes and colour sets, bought with coins.
// Colour sets only change how each colour looks; puzzles stay exactly the same.
import { setColorSet } from './colors.js';

export const BOTTLE_STYLES = [
  { id: 'potion', name: 'Potion Bottle', price: 0 },
  { id: 'tube', name: 'Test Tube', price: 300 },
  { id: 'flask', name: 'Round Flask', price: 500 },
  { id: 'crystal', name: 'Crystal Vial', price: 800 },
];

// Each set keeps all 8 colours far apart in hue and brightness so they are easy to tell apart.
export const COLOR_SETS = [
  { id: 'classic', name: 'Classic Magic', price: 0, colors: {
    FIRE: ['#ff5b3d', '#ffb37a', '#ff7a3d'], NATURE: ['#3ddc7a', '#a8ffcf', '#2ef07a'],
    OCEAN: ['#2f8dff', '#a7d4ff', '#3fb2ff'], LIGHTNING: ['#ffd93d', '#fff2ad', '#ffe14d'],
    MYSTIC: ['#b25bff', '#ddb3ff', '#c86bff'], ICE: ['#3de3f0', '#b3f7ff', '#4df0ea'],
    SHADOW: ['#5a3fb0', '#a894e0', '#7a5fd0'], CRYSTAL: ['#ff6fd8', '#ffc2ef', '#ff8fe0'] } },
  { id: 'pastel', name: 'Pastel Dream', price: 250, colors: {
    FIRE: ['#ff8a7a', '#ffd3cc', '#ffa598'], NATURE: ['#7fd99a', '#d4f7df', '#9be8b1'],
    OCEAN: ['#7aa8f5', '#d3e5ff', '#97bdff'], LIGHTNING: ['#ffe07a', '#fff6cc', '#ffe99a'],
    MYSTIC: ['#b994f5', '#e9dbff', '#c9aaff'], ICE: ['#7ee6e6', '#d6fbfb', '#9ff0f0'],
    SHADOW: ['#a39a92', '#e3ddd8', '#bdb4ab'], CRYSTAL: ['#f59ad6', '#ffdaf3', '#ffb3e4'] } },
  { id: 'neon', name: 'Neon Glow', price: 400, colors: {
    FIRE: ['#ff2a2a', '#ff9a9a', '#ff3b3b'], NATURE: ['#39ff14', '#c4ffb3', '#5cff3a'],
    OCEAN: ['#2a5bff', '#a9bcff', '#4a74ff'], LIGHTNING: ['#fff01f', '#fffaa8', '#fff34d'],
    MYSTIC: ['#bc13fe', '#e7a6ff', '#c93dff'], ICE: ['#00f0ff', '#aefaff', '#33f3ff'],
    SHADOW: ['#ff8c00', '#ffd09a', '#ffa030'], CRYSTAL: ['#ff10a0', '#ff9fd6', '#ff3db3'] } },
  { id: 'jewel', name: 'Jewel Box', price: 600, colors: {
    FIRE: ['#c4123a', '#f27a92', '#e0244f'], NATURE: ['#0f9d58', '#7fdcae', '#16b868'],
    OCEAN: ['#1546c9', '#8aa6f0', '#2a5ee0'], LIGHTNING: ['#f2a50c', '#ffd88a', '#ffb52e'],
    MYSTIC: ['#8e2fd1', '#cf9cf5', '#a447e8'], ICE: ['#19b8b8', '#9cecec', '#25cfcf'],
    SHADOW: ['#e8e4dc', '#ffffff', '#f5f2ec'], CRYSTAL: ['#e8559a', '#f8b4d4', '#f06aa8'] } },
];

export function defaultStyles() {
  return { bottle: 'potion', colors: 'classic', owned: ['potion', 'classic'] };
}

export function ensureStyles(save) {
  if (!save.styles) save.styles = defaultStyles();
  return save.styles;
}

export function findItem(kind, id) {
  return (kind === 'bottle' ? BOTTLE_STYLES : COLOR_SETS).find((x) => x.id === id);
}

// Puts the chosen look on screen: bottle shape as a class on the board, colours via colors.js.
export function applyStyles(save) {
  const st = ensureStyles(save);
  const board = document.getElementById('board');
  BOTTLE_STYLES.forEach((b) => board.classList.toggle(`bottle-${b.id}`, b.id === st.bottle));
  const set = findItem('colors', st.colors) || COLOR_SETS[0];
  setColorSet(set.colors);
}
