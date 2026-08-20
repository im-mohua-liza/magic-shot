import { writeSave } from './saveSystem.js';

export function addCoins(save, amount) {
  save.coins += amount;
  writeSave(save);
  return save.coins;
}

export function spendCoins(save, amount) {
  if (save.coins < amount) return false;
  save.coins -= amount;
  writeSave(save);
  return true;
}

export const REWARDS = {
  levelComplete: 20,
  starBonus: 10, // per star beyond the first
  dailyByStreakDay: [50, 75, 100, 150, 200, 250, 400],
};
