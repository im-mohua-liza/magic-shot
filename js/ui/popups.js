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

// Big praise word over a dimmed board, while the confetti flies.
export function showWinBurst(word) {
  const el = document.getElementById('win-burst');
  el.querySelector('.win-word').innerHTML = [...word]
    .map((ch, i) => `<span style="animation-delay:${i * 45}ms">${ch}</span>`).join('');
  el.classList.add('show');
}

export function hideWinBurst() {
  document.getElementById('win-burst').classList.remove('show');
}

const winTimers = [];

export function renderLevelComplete({ stars, moves, best, coins, title: heading, note, nextLabel, onLetter, onStar, onTick }) {
  winTimers.forEach(clearTimeout);
  winTimers.length = 0;
  const later = (fn, ms) => winTimers.push(setTimeout(fn, ms));

  // Title letters pop in one by one.
  const title = document.querySelector('#overlay-complete h2');
  const text = heading || 'LEVEL COMPLETE!';
  title.innerHTML = [...text]
    .map((ch, i) => `<span class="pop-letter" style="animation-delay:${180 + i * 45}ms">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
  if (onLetter) [...text].forEach((ch, i) => { if (ch !== ' ') later(() => onLetter(i), 180 + i * 45); });

  // Earned stars fly in with a ring of sparkles.
  const starStart = 260 + text.length * 45;
  const starEls = document.querySelectorAll('#overlay-complete .star');
  starEls.forEach((s) => s.classList.remove('earned', 'landed'));
  starEls.forEach((s, i) => {
    if (i < stars) {
      later(() => {
        s.classList.add('earned', 'landed');
        if (onStar) onStar(i);
      }, starStart + i * 330);
    }
  });

  // Coins count up.
  const coinEl = document.getElementById('complete-coins');
  coinEl.textContent = '+0 Coins';
  const countStart = starStart + Math.max(1, stars) * 330 + 100;
  const steps = 14;
  for (let k = 1; k <= steps; k++) {
    later(() => {
      coinEl.textContent = `+${Math.round((coins * k) / steps)} Coins`;
      if (onTick) onTick();
    }, countStart + k * 45);
  }

  document.getElementById('complete-moves').textContent = `Moves: ${moves} • Best: ${best}`;
  const noteEl = document.getElementById('complete-note');
  noteEl.textContent = note || '';
  noteEl.hidden = !note;
  document.getElementById('btn-next').textContent = nextLabel || 'NEXT';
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
