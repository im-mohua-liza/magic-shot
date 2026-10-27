// Original magical color palette — no borrowed branding or artwork, just themed gradients.
export const PALETTE = [
  { id: 'FIRE', name: 'Fire Magic', base: '#ff5b3d', light: '#ffb37a', glow: '#ff7a3d' },
  { id: 'NATURE', name: 'Nature Magic', base: '#3ddc7a', light: '#a8ffcf', glow: '#2ef07a' },
  { id: 'OCEAN', name: 'Ocean Magic', base: '#2f8dff', light: '#a7d4ff', glow: '#3fb2ff' },
  { id: 'LIGHTNING', name: 'Lightning Magic', base: '#ffd93d', light: '#fff2ad', glow: '#ffe14d' },
  { id: 'MYSTIC', name: 'Mystic Magic', base: '#b25bff', light: '#ddb3ff', glow: '#c86bff' },
  { id: 'ICE', name: 'Ice Magic', base: '#3de3f0', light: '#b3f7ff', glow: '#4df0ea' },
  { id: 'SHADOW', name: 'Shadow Magic', base: '#5a3fb0', light: '#a894e0', glow: '#7a5fd0' },
  { id: 'CRYSTAL', name: 'Crystal Magic', base: '#ff6fd8', light: '#ffc2ef', glow: '#ff8fe0' },
];

const BY_ID = Object.fromEntries(PALETTE.map((c) => [c.id, c]));

// Active colour set (from the Styles screen). Maps id -> [base, light, glow].
let activeSet = null;

export function setColorSet(colors) {
  activeSet = colors || null;
}

export function colorInfo(id) {
  const c = BY_ID[id];
  const o = activeSet && activeSet[id];
  if (!o) return c;
  return { ...c, base: o[0], light: o[1], glow: o[2] };
}

export function paletteSlice(n) {
  return PALETTE.slice(0, Math.min(n, PALETTE.length));
}
