// Local persistence layer. Structured so a future cloud-sync backend can slot in behind
// the same load()/save() interface without touching callers.
const STORAGE_KEY = 'magicShot.save.v1';

export function defaultSave() {
  return {
    currentLevel: 1,
    highestUnlocked: 1,
    completedLevels: {}, // levelNum -> { stars, bestMoves }
    coins: 150,
    settings: { music: true, sfx: true },
    dailyReward: { lastClaimISO: null, streak: 0 },
    tutorialSeen: false,
    mysterySeen: false,
    introSeen: false,
    dailyPuzzle: { lastDoneKey: null, streak: 0, bestStreak: 0, todayBest: null },
    stats: { mysteryWon: 0, dailyWon: 0, cleanWins: 0 },
    trophies: [], // ids of trophies already earned (and paid out)
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw);
    return { ...defaultSave(), ...parsed };
  } catch (e) {
    console.warn('Magic Shot: save data unreadable, starting fresh.', e);
    return defaultSave();
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch (e) {
    console.warn('Magic Shot: could not persist save.', e);
  }
}

export function recordLevelResult(save, level, stars, moves) {
  const prev = save.completedLevels[level];
  const bestMoves = prev ? Math.min(prev.bestMoves, moves) : moves;
  const bestStars = prev ? Math.max(prev.stars, stars) : stars;
  save.completedLevels[level] = { stars: bestStars, bestMoves };
  if (level + 1 > save.highestUnlocked) save.highestUnlocked = level + 1;
  writeSave(save);
}
