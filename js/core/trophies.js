// Trophies: goals that pay coins once. Each one reads progress from the save.
import { writeSave } from './saveSystem.js';

const threeStarCount = (s) => Object.values(s.completedLevels).filter((r) => r.stars === 3).length;
const levelsDone = (s) => s.highestUnlocked - 1;
const stat = (k) => (s) => (s.stats && s.stats[k]) || 0;

export const TROPHIES = [
  { id: 'first', icon: '🧪', name: 'First Brew', desc: 'Finish level 1', goal: 1, reward: 25, value: levelsDone },
  { id: 'lv10', icon: '🌲', name: 'Forest Graduate', desc: 'Finish Mystic Forest (level 10)', goal: 10, reward: 50, value: levelsDone },
  { id: 'lv30', icon: '🌊', name: 'Halfway Wizard', desc: 'Finish level 30', goal: 30, reward: 100, value: levelsDone },
  { id: 'lv60', icon: '🌌', name: 'World Walker', desc: 'Finish all six worlds (level 60)', goal: 60, reward: 200, value: levelsDone },
  { id: 'lv100', icon: '👑', name: 'Potion Legend', desc: 'Finish level 100', goal: 100, reward: 400, value: levelsDone },
  { id: 'stars10', icon: '⭐', name: 'Star Collector', desc: 'Get 3 stars on 10 levels', goal: 10, reward: 75, value: threeStarCount },
  { id: 'stars30', icon: '🌟', name: 'Star Hoarder', desc: 'Get 3 stars on 30 levels', goal: 30, reward: 200, value: threeStarCount },
  { id: 'mystery1', icon: '❔', name: 'Seer', desc: 'Solve a Mystery level', goal: 1, reward: 40, value: stat('mysteryWon') },
  { id: 'mystery10', icon: '🔮', name: 'Oracle', desc: 'Solve 10 Mystery levels', goal: 10, reward: 150, value: stat('mysteryWon') },
  { id: 'daily1', icon: '📅', name: 'Daily Brewer', desc: 'Solve a Daily Puzzle', goal: 1, reward: 40, value: stat('dailyWon') },
  { id: 'daily7', icon: '🔥', name: 'Week of Magic', desc: 'Solve the Daily Puzzle 7 days in a row', goal: 7, reward: 250, value: (s) => s.dailyPuzzle.bestStreak || 0 },
  { id: 'clean5', icon: '🎯', name: 'No Take-backs', desc: 'Win 5 levels without Undo, hints or powers', goal: 5, reward: 75, value: stat('cleanWins') },
  { id: 'style', icon: '🎨', name: 'Fashion Mage', desc: 'Unlock a new bottle or colour style', goal: 1, reward: 40, value: (s) => (s.styles ? s.styles.owned.length - 2 : 0) },
  { id: 'chest7', icon: '🎁', name: 'Loyal Apprentice', desc: 'Open the daily chest 7 days in a row', goal: 7, reward: 150, value: (s) => s.dailyReward.streak || 0 },
];

export function trophyProgress(save, t) {
  const earned = save.trophies.includes(t.id);
  const v = Math.min(t.goal, Math.max(0, t.value(save)));
  return { earned, value: earned ? t.goal : v };
}

// Pays out every trophy that is newly reached. Returns the list of new ones.
export function checkTrophies(save) {
  if (!Array.isArray(save.trophies)) save.trophies = [];
  const fresh = TROPHIES.filter((t) => !save.trophies.includes(t.id) && t.value(save) >= t.goal);
  if (!fresh.length) return [];
  fresh.forEach((t) => {
    save.trophies.push(t.id);
    save.coins += t.reward;
  });
  writeSave(save);
  return fresh;
}
