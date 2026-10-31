// Procedural level generation with mandatory solvability validation (requirement: every
// playable level must be solvable — unsolvable candidates are rejected and regenerated).
import { paletteSlice } from './colors.js';
import { isSolved } from './pourLogic.js';
import { solve } from './solver.js';

export const CAPACITY = 4;
export const WORLDS = [
  'Mystic Forest',
  'Crystal Cave',
  'Ocean Kingdom',
  'Fire Realm',
  'Shadow Castle',
  'Celestial Realm',
];

export const LEVELS_PER_WORLD = 10;

// Worlds loop forever: level 61 starts Mystic Forest again as "Mystic Forest II".
export function worldIndexForLevel(level) {
  return Math.floor((level - 1) / LEVELS_PER_WORLD) % WORLDS.length;
}

export function worldNameForLevel(level) {
  return WORLDS[worldIndexForLevel(level)];
}

const ROMAN = ['', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

// Name shown to players, with a round number after the first lap ("Fire Realm III").
export function worldLabelForLevel(level) {
  const lap = Math.floor((level - 1) / (WORLDS.length * LEVELS_PER_WORLD));
  const name = worldNameForLevel(level);
  if (lap === 0) return name;
  return `${name} ${ROMAN[lap] || lap + 1}`;
}

// Seeded PRNG (mulberry32) so a given level number always produces the same puzzle.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(level) {
  // Fixed salt keeps this distinct from any other RNG use in the codebase.
  let h = 0x9e3779b9 ^ level * 2654435761;
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return (h ^ (h >>> 16)) >>> 0;
}

function difficultyForLevel(level) {
  if (level <= 1) return { numColors: 2, numEmpty: 2 };
  if (level <= 5) return { numColors: 3, numEmpty: 2 };
  if (level <= 10) return { numColors: 4, numEmpty: 2 };
  if (level <= 15) return { numColors: 5, numEmpty: 2 };
  if (level <= 20) return { numColors: 5, numEmpty: 1 };
  if (level <= 30) return { numColors: 6, numEmpty: 2 };
  if (level <= 40) return { numColors: 7, numEmpty: 2 };
  if (level <= 50) return { numColors: 8, numEmpty: 2 };
  return { numColors: 8, numEmpty: 1 };
}

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function dealCandidate(numColors, numEmpty, rng) {
  const colors = paletteSlice(numColors).map((c) => c.id);
  let units = [];
  for (const c of colors) {
    for (let i = 0; i < CAPACITY; i++) units.push(c);
  }
  units = shuffle(units, rng);

  const bottles = [];
  for (let i = 0; i < numColors; i++) {
    bottles.push(units.slice(i * CAPACITY, i * CAPACITY + CAPACITY));
  }
  for (let i = 0; i < numEmpty; i++) bottles.push([]);
  return shuffle(bottles, rng);
}

// Mystery levels: every 3rd level from level 9 hides all but the top layer of each bottle.
export function isMysteryLevel(level) {
  return level >= 9 && level % 3 === 0;
}

// How many bottom layers start hidden in each bottle (all but the top one).
export function startingHidden(bottles, capacity) {
  return bottles.map((b) => (isSolved([b], capacity) ? 0 : Math.max(0, b.length - 1)));
}

// Generates a validated, guaranteed-solvable level. Deterministic per level number.
export function generateLevel(level) {
  const { numColors, numEmpty } = difficultyForLevel(level);
  return buildLevel({
    seed: hashSeed(level),
    numColors,
    numEmpty,
    mystery: isMysteryLevel(level),
    meta: { level, world: worldLabelForLevel(level), worldIndex: worldIndexForLevel(level) },
  });
}

// Today's date as a number like 20261031 (player's local day).
export function todayKey(d = new Date()) {
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

// One Daily Puzzle per day: same puzzle for every player on that date, always a mystery.
export function generateDailyLevel(dateKey) {
  const y = Math.floor(dateKey / 10000);
  const m = Math.floor(dateKey / 100) % 100;
  const d = dateKey % 100;
  const date = new Date(y, m - 1, d);
  const label = date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  return buildLevel({
    seed: hashSeed((dateKey ^ 0x5bd1e995) >>> 0),
    numColors: 7,
    numEmpty: 2,
    mystery: true,
    meta: { level: 0, daily: dateKey, world: `Daily Puzzle · ${label}`, worldIndex: (y * 372 + m * 31 + d) % WORLDS.length },
  });
}

function buildLevel({ seed, numColors, numEmpty, mystery, meta }) {
  const rng = mulberry32(seed);
  const maxOuterAttempts = 4;
  for (let outer = 0; outer < maxOuterAttempts; outer++) {
    const attempts = 12;
    let best = null;
    for (let i = 0; i < attempts; i++) {
      const candidate = dealCandidate(numColors, numEmpty, rng);
      if (isSolved(candidate, CAPACITY)) continue;
      const solution = solve(candidate, CAPACITY, { maxStates: 60000 });
      if (solution) {
        best = { candidate, solution };
        break; // First validated-solvable candidate wins — keeps generation snappy.
      }
    }
    if (best) {
      return {
        ...meta,
        capacity: CAPACITY,
        colors: paletteSlice(numColors).map((c) => c.id),
        bottles: best.candidate,
        hidden: mystery ? startingHidden(best.candidate, CAPACITY) : best.candidate.map(() => 0),
        mystery,
        parMoves: best.solution.length,
      };
    }
    // Extremely unlucky run — widen the search by giving the player one more empty bottle.
    numEmpty += 1;
  }

  // Last-resort guaranteed-solvable fallback: fully sorted-but-split trivial puzzle.
  return { ...trivialFallbackLevel(meta.level, numColors), ...meta };
}

function trivialFallbackLevel(level, numColors) {
  const colors = paletteSlice(Math.max(2, numColors)).map((c) => c.id);
  const bottles = colors.map((c) => new Array(CAPACITY).fill(c));
  bottles.push([]);
  bottles.push([]);
  // Break exactly one bottle in half with an empty so there's still something to solve.
  if (bottles[0].length === CAPACITY) {
    const moved = bottles[0].splice(CAPACITY / 2);
    bottles[bottles.length - 1] = moved;
  }
  return {
    level,
    world: worldLabelForLevel(level),
    worldIndex: worldIndexForLevel(level),
    capacity: CAPACITY,
    colors,
    bottles,
    hidden: bottles.map(() => 0),
    mystery: false,
    parMoves: 2,
  };
}

// Used by the Magic Shuffle power-up: redistributes whatever liquid units currently
// exist across the same bottle count/capacity into a fresh, validated-solvable layout.
export function shuffleRemaining(bottles, capacity, seedBump = 0) {
  const rng = mulberry32((hashSeed(bottles.flat().length + bottles.length) ^ seedBump) >>> 0);
  const units = shuffle(bottles.flat(), rng);
  const numBottles = bottles.length;

  for (let attempt = 0; attempt < 40; attempt++) {
    const order = shuffle(units, rng);
    const candidate = Array.from({ length: numBottles }, () => []);
    // Round-robin deal so units spread evenly across bottles rather than filling front-to-back.
    let idx = 0;
    for (const unit of order) {
      let placed = false;
      for (let tries = 0; tries < numBottles; tries++) {
        const b = candidate[idx % numBottles];
        idx++;
        if (b.length < capacity) {
          b.push(unit);
          placed = true;
          break;
        }
      }
      if (!placed) break;
    }
    if (isSolved(candidate, capacity)) continue;
    const solution = solve(candidate, capacity, { maxStates: 80000 });
    if (solution) return candidate;
  }
  return bottles; // Fallback: leave untouched if we somehow can't find a solvable reshuffle.
}

// Star thresholds derived from the solver's optimal move count.
// Mystery levels get some slack: the solver sees the hidden layers, the player can't.
export function starThresholds(parMoves, mystery = false) {
  const three = mystery ? parMoves + Math.ceil(parMoves * 0.3) : parMoves;
  return {
    three,
    two: three + Math.ceil(parMoves * 0.5) + 2,
  };
}

export function starsForMoves(movesUsed, parMoves, mystery = false) {
  const t = starThresholds(parMoves, mystery);
  if (movesUsed <= t.three) return 3;
  if (movesUsed <= t.two) return 2;
  return 1;
}
