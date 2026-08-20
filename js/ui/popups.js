import { REWARDS } from '../core/currency.js';

function overlay(id) {
  return document.getElementById(id);
}

export function show(id) {
  overlay(id).classList.add('show');
}

export function hide(id) {
  overlay(id).classList.remove('show');
}

let toastTimer = null;
export function toast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

export function renderLevelComplete({ stars, moves, best, coins }) {
  const starEls = document.querySelectorAll('#overlay-complete .star');
  starEls.forEach((s) => s.classList.remove('earned'));
  starEls.forEach((s, i) => {
    if (i < stars) {
      setTimeout(() => s.classList.add('earned'), 250 + i * 220);
    }
  });
  document.getElementById('complete-moves').textContent = `Moves: ${moves} • Best: ${best}`;
  document.getElementById('complete-coins').textContent = `+${coins} Coins`;
  show('overlay-complete');
}

export function computeCoinsEarned(stars) {
  return REWARDS.levelComplete + (stars - 1) * REWARDS.starBonus;
}

export function renderDailyChest(save) {
  const container = document.getElementById('chest-days');
  container.innerHTML = '';
  const claimedCount = save.dailyReward.streak || 0;
  const today = new Date().toDateString();
  const alreadyClaimedToday = save.dailyReward.lastClaimISO === today;
  // Day-in-cycle (1-7): if today's already claimed, show the day just claimed;
  // otherwise show the upcoming day, both wrapped into the 7-day chest cycle.
  const currentDay = alreadyClaimedToday
    ? ((claimedCount - 1) % 7) + 1
    : (claimedCount % 7) + 1;

  const emojis = ['✨', '🔮', '💎', '⚡', '🌟', '🪄', '👑'];
  for (let day = 1; day <= 7; day++) {
    const div = document.createElement('div');
    div.className = 'chest-day';
    const claimed = day < currentDay || (day === currentDay && alreadyClaimedToday);
    const isToday = day === currentDay && !alreadyClaimedToday;
    if (claimed) div.classList.add('claimed');
    if (isToday) div.classList.add('today');
    const reward = REWARDS.dailyByStreakDay[day - 1];
    div.innerHTML = `<span class="chest-emoji">${emojis[day - 1]}</span>Day ${day}<br>${day === 7 ? 'Special' : reward + 'c'}`;
    container.appendChild(div);
  }

  const claimBtn = document.getElementById('btn-daily-claim');
  claimBtn.disabled = alreadyClaimedToday;
  claimBtn.textContent = alreadyClaimedToday ? 'COME BACK TOMORROW' : 'CLAIM';
  return { alreadyClaimedToday, currentDay };
}

export function applySettingsToggles(save) {
  document.getElementById('toggle-music').classList.toggle('on', save.settings.music);
  document.getElementById('toggle-sfx').classList.toggle('on', save.settings.sfx);
}
