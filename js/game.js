import { evaluatePour, applyPour, isSolved, cloneBottles } from './core/pourLogic.js';
import { findHintMove } from './core/solver.js';
import { generateLevel, generateDailyLevel, todayKey, starsForMoves, shuffleRemaining } from './core/levelGenerator.js';
import { loadSave, writeSave, recordLevelResult, defaultSave } from './core/saveSystem.js';
import { addCoins, spendCoins, REWARDS } from './core/currency.js';
import { POWERS } from './core/powerUps.js';
import { audio } from './audio/audioManager.js';
import * as BV from './ui/bottleView.js';
import { colorInfo } from './core/colors.js';
import { track, offerReward } from './core/stratosHooks.js';
import * as Popups from './ui/popups.js';
import { renderLevelMap } from './ui/levelMap.js';
import { tutorial } from './ui/tutorial.js';
import { startIntro, stopIntro } from './ui/intro.js';
import { setWorldScene } from './ui/worldScene.js';
import { TROPHIES, trophyProgress, checkTrophies } from './core/trophies.js';
import { BOTTLE_STYLES, COLOR_SETS, ensureStyles, findItem, applyStyles } from './core/styles.js';

let save = loadSave();
let state = null; // active level runtime state
let bottleEls = [];
let confirmingReset = false;
let lastResult = null; // { level, moves, stars } for the Share button
let resetConfirmTimer = null;
let pouring = false; // a pour animation is playing; bottle taps wait
let boardVersion = 0; // goes up whenever the board is rebuilt (undo, restart...)

function renderBoardNow() {
  boardVersion += 1;
  pouring = false;
  return BV.renderBoard($('board'), state.bottles, state.levelDef.capacity, handleBottleClick, state.hidden);
}

const $ = (id) => document.getElementById(id);

function showScreen(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  $(id).classList.add('active');
}

function updateCoinsDisplays() {
  $('map-coins').textContent = save.coins;
  $('game-coins').textContent = save.coins;
}

function bestMovesForCurrent() {
  if (state.mode === 'daily') {
    const dp = save.dailyPuzzle;
    return dp.todayBest && dp.todayBest.key === state.levelDef.daily ? dp.todayBest.moves : null;
  }
  const rec = save.completedLevels[state.levelDef.level];
  return rec ? rec.bestMoves : null;
}

function updateMovesBanner() {
  const best = bestMovesForCurrent();
  $('moves-banner').textContent = best !== null
    ? `Moves: ${state.movesCount}  •  Best: ${best}`
    : `Moves: ${state.movesCount}`;
}

// Using Undo, a hint or a power means the win doesn't count as "clean".
function markHelped() {
  if (state) state.usedHelp = true;
}

// Pays out any newly reached trophies and tells the player.
function awardTrophies() {
  const fresh = checkTrophies(save);
  if (!fresh.length) return;
  updateCoinsDisplays();
  updateTrophyBadge();
  const total = fresh.reduce((n, t) => n + t.reward, 0);
  audio.trophy();
  Popups.toast(fresh.length === 1
    ? `🏆 ${fresh[0].name}! +${total} coins`
    : `🏆 ${fresh.length} trophies! +${total} coins`);
}

function updateUndoButtonState() {
  $('btn-undo').disabled = state.history.length === 0;
}

// ---------- Screen: Menu / Map ----------

function goToMenu() {
  updateDailyButton();
  updateTrophyBadge();
  showScreen('screen-menu');
}

function goToMap() {
  updateCoinsDisplays();
  renderLevelMap($('map-scroll'), save, startLevel);
  showScreen('screen-map');
}

// ---------- Screen: Game ----------

function startLevel(levelNum) {
  save.currentLevel = levelNum;
  writeSave(save);
  loadPuzzle('level', () => generateLevel(levelNum));
}

function startDaily() {
  loadPuzzle('daily', () => generateDailyLevel(todayKey()));
}

function loadPuzzle(mode, makeLevel) {
  showScreen('screen-game');
  Popups.show('overlay-loading');

  // Defer the (potentially heavy, for high-color levels) generation + validation
  // one tick so the loading spinner actually gets to paint before we block the thread.
  setTimeout(() => {
    const levelDef = makeLevel();
    const levelNum = levelDef.level;
    state = {
      mode,
      levelDef,
      bottles: cloneBottles(levelDef.bottles),
      hidden: levelDef.hidden.slice(),
      history: [],
      movesCount: 0,
      selectedIndex: null,
      colorBreakArmed: false,
      colorVisionPickMode: false,
      usedHelp: false,
      powerFlags: { extraBottleUsed: false, colorBreakUsed: false, magicShuffleUsed: false },
    };
    renderGameScreen();
    Popups.hide('overlay-loading');
    track(mode === 'daily' ? 'daily_start' : 'level_start', { level: levelNum, world: levelDef.world });

    if (levelDef.mystery && !save.mysterySeen) {
      setTimeout(() => Popups.show('overlay-mystery'), 350);
    }

    if (mode === 'level' && levelNum === 1 && !save.tutorialSeen) {
      setTimeout(() => tutorial.start(levelDef, $('board'), () => {
        save.tutorialSeen = true;
        writeSave(save);
      }), 500);
    }
  }, 30);
}

function renderGameScreen() {
  $('game-level-label').textContent = state.mode === 'daily'
    ? 'Daily Puzzle'
    : `Level ${state.levelDef.level}${state.levelDef.mystery ? ' ❔' : ''}`;
  $('world-banner').textContent = state.levelDef.world;
  setWorldScene($('world-scene'), state.levelDef.worldIndex);
  updateMovesBanner();
  updateCoinsDisplays();
  bottleEls = renderBoardNow();
  updateUndoButtonState();
}

function handleBottleClick(idx) {
  if (pouring) return;
  if (state.colorVisionPickMode) {
    resolveColorVisionPick(idx);
    return;
  }

  if (state.selectedIndex === null) {
    if (state.bottles[idx].length === 0) return; // nothing to pour from an empty bottle
    state.selectedIndex = idx;
    BV.setSelected(bottleEls[idx], true);
    BV.playSelectSwirl(bottleEls[idx]);
    audio.select();
    tutorial.notify({ selectedIndex: idx, lastMove: null });
    return;
  }

  if (state.selectedIndex === idx) {
    BV.setSelected(bottleEls[idx], false);
    state.selectedIndex = null;
    return;
  }

  const from = state.selectedIndex;
  const to = idx;
  const evalResult = evaluatePour(state.bottles, state.levelDef.capacity, from, to, {
    ignoreColorMatch: state.colorBreakArmed,
  });

  BV.setSelected(bottleEls[from], false);
  state.selectedIndex = null;

  if (!evalResult.valid) {
    BV.shakeBottle(bottleEls[to]);
    audio.invalid();
    return;
  }

  performPour(from, to, evalResult);
}

async function performPour(from, to, evalResult) {
  const usedColorBreak = state.colorBreakArmed;
  const cap = state.levelDef.capacity;
  const version = boardVersion;
  const toWasDone = BV.isBottleComplete(state.bottles[to], cap);
  const fromLen = state.bottles[from].length;
  const toLen = state.bottles[to].length;
  let solved = false;
  pouring = true;
  audio.whoosh();
  await BV.playPourEffect(bottleEls[from], bottleEls[to], {
    color: evalResult.color,
    amount: evalResult.amount,
    fromLen,
    toLen,
    onStream: (ms) => audio.pourStream(ms, toLen / cap, (toLen + evalResult.amount) / cap),
    onPoured: () => {
      if (version !== boardVersion) return; // board was rebuilt mid-pour
      solved = applyPourMove(from, to, usedColorBreak);
      if (!toWasDone && BV.isBottleComplete(state.bottles[to], cap)) {
        BV.playBottleComplete(bottleEls[to], state.bottles[to][0]);
        audio.bottleComplete();
      }
    },
  });
  if (version !== boardVersion) return;
  if (solved) {
    setTimeout(onLevelSolved, 650);
    return; // stay locked: the level is won
  }
  pouring = false;
}

function applyPourMove(from, to, usedColorBreak) {
  state.history.push({ bottles: cloneBottles(state.bottles), hidden: state.hidden.slice(), movesCount: state.movesCount, colorBreakArmed: state.colorBreakArmed });
  const { bottles: next } = applyPour(state.bottles, state.levelDef.capacity, from, to, {
    ignoreColorMatch: usedColorBreak,
  });
  state.bottles = next;
  state.movesCount += 1;
  if (usedColorBreak) state.colorBreakArmed = false;

  const revealed = updateHidden([from, to]);
  BV.syncBottleSlots(bottleEls[from], state.bottles[from], state.levelDef.capacity, state.hidden[from]);
  BV.syncBottleSlots(bottleEls[to], state.bottles[to], state.levelDef.capacity, state.hidden[to]);
  revealed.forEach(({ bottle, slot }) => {
    BV.playReveal(bottleEls[bottle], slot, state.bottles[bottle][slot]);
  });
  if (revealed.length) audio.reveal();

  updateMovesBanner();
  updateUndoButtonState();
  tutorial.notify({ selectedIndex: null, lastMove: { from, to } });

  return isSolved(state.bottles, state.levelDef.capacity);
}

// Mystery layers: a hidden layer shows once it reaches the top of its bottle, and a
// finished bottle shows everything. Returns the slots that were just uncovered.
function updateHidden(indices) {
  const cap = state.levelDef.capacity;
  const revealed = [];
  indices.forEach((i) => {
    const b = state.bottles[i];
    const before = state.hidden[i] || 0;
    let after = Math.min(before, Math.max(0, b.length - 1));
    if (BV.isBottleComplete(b, cap)) after = 0;
    for (let k = after; k < before && k < b.length; k++) revealed.push({ bottle: i, slot: k });
    state.hidden[i] = after;
  });
  return revealed;
}

function restoreSnapshot(prev) {
  state.bottles = prev.bottles;
  state.hidden = prev.hidden;
  state.movesCount = prev.movesCount;
  state.colorBreakArmed = prev.colorBreakArmed;
}

function undo() {
  if (state.history.length === 0) return;
  markHelped();
  restoreSnapshot(state.history.pop());
  if (state.selectedIndex !== null) {
    BV.setSelected(bottleEls[state.selectedIndex], false);
    state.selectedIndex = null;
  }
  bottleEls = renderBoardNow();
  updateMovesBanner();
  updateUndoButtonState();
  audio.buttonClick();
}

function magicUndo() {
  if (!spendCoins(save, POWERS.magicUndo.cost)) {
    Popups.toast('Not enough coins');
    return;
  }
  markHelped();
  let steps = 0;
  while (state.history.length > 0 && steps < 3) {
    restoreSnapshot(state.history.pop());
    steps++;
  }
  if (state.selectedIndex !== null) state.selectedIndex = null;
  bottleEls = renderBoardNow();
  updateMovesBanner();
  updateUndoButtonState();
  updateCoinsDisplays();
  audio.hint();
  Popups.toast(`Magic Undo rewound ${steps} move${steps === 1 ? '' : 's'}!`);
}

function openRestartConfirm() {
  Popups.show('overlay-restart');
}

function confirmRestart() {
  Popups.hide('overlay-restart');
  track('level_restart', { level: state.levelDef.level, moves: state.movesCount });
  state.bottles = cloneBottles(state.levelDef.bottles);
  state.hidden = state.levelDef.hidden.slice();
  state.usedHelp = false;
  state.history = [];
  state.movesCount = 0;
  state.selectedIndex = null;
  state.colorBreakArmed = false;
  state.colorVisionPickMode = false;
  state.powerFlags = { extraBottleUsed: false, colorBreakUsed: false, magicShuffleUsed: false };
  bottleEls = renderBoardNow();
  updateMovesBanner();
  updateUndoButtonState();
  audio.buttonClick();
}

function useHint() {
  if (!spendCoins(save, POWERS.hint.cost)) {
    offerFreeHelp('hint');
    return;
  }
  updateCoinsDisplays();
  showHint();
}

function showHint() {
  markHelped();
  const move = findHintMove(state.bottles, state.levelDef.capacity);
  if (!move) {
    Popups.toast('No helpful move found');
    return;
  }
  audio.hint();
  BV.setHintGlow(bottleEls[move.from], true);
  BV.setHintGlow(bottleEls[move.to], true);
  setTimeout(() => {
    BV.setHintGlow(bottleEls[move.from], false);
    BV.setHintGlow(bottleEls[move.to], false);
  }, 2400);
}

// ---------- Magic Powers ----------

function openPowersMenu() {
  const list = $('powers-list');
  list.innerHTML = '';
  ['colorVision', 'extraBottle', 'colorBreak', 'magicShuffle', 'magicUndo'].forEach((id) => {
    const def = POWERS[id];
    const used = def.oncePerLevel && state.powerFlags[`${id}Used`];
    const disabled = used || (id === 'magicUndo' && state.history.length === 0);
    const row = document.createElement('button');
    row.className = 'power-row';
    row.disabled = disabled;
    row.innerHTML = `
      <div class="power-info">
        <span class="power-name">${def.name}</span>
        <span class="power-desc">${used ? 'Already used this level' : def.description}</span>
      </div>
      <span class="power-cost">${used ? '✓' : def.cost + 'c'}</span>`;
    row.addEventListener('click', () => {
      Popups.hide('overlay-powers');
      if (id === 'magicUndo') magicUndo();
      else usePower(id);
    });
    list.appendChild(row);
  });
  Popups.show('overlay-powers');
}

function usePower(id) {
  const def = POWERS[id];
  if (def.oncePerLevel && state.powerFlags[`${id}Used`]) return;
  if (!spendCoins(save, def.cost)) {
    if (id === 'extraBottle') offerFreeHelp('extraBottle');
    else Popups.toast('Not enough coins');
    return;
  }
  updateCoinsDisplays();
  audio.buttonClick();
  markHelped();

  if (id === 'colorVision') {
    state.colorVisionPickMode = true;
    Popups.toast('Tap any bottle to reveal all its matches');
    return;
  }

  if (id === 'extraBottle') {
    addExtraBottle();
    return;
  }

  if (id === 'colorBreak') {
    state.powerFlags.colorBreakUsed = true;
    state.colorBreakArmed = true;
    Popups.toast('Color Break armed — your next pour ignores color matching!');
    return;
  }

  if (id === 'magicShuffle') {
    state.powerFlags.magicShuffleUsed = true;
    state.bottles = shuffleRemaining(state.bottles, state.levelDef.capacity);
    state.hidden = state.bottles.map(() => 0); // reshuffled layers are all shown
    state.history = [];
    state.selectedIndex = null;
    bottleEls = renderBoardNow();
    updateMovesBanner();
    updateUndoButtonState();
    Popups.toast('The puzzle has been magically reshuffled!');
  }
}

function addExtraBottle() {
  state.powerFlags.extraBottleUsed = true;
  state.bottles.push([]);
  state.hidden.push(0);
  bottleEls = renderBoardNow();
  Popups.toast('A temporary bottle has appeared!');
}

// ---------- Free help when out of coins (rewarded moment) ----------

let pendingHelp = null;

function offerFreeHelp(kind) {
  pendingHelp = kind;
  const isHint = kind === 'hint';
  $('reward-text').textContent = isHint
    ? 'Get a free hint to keep going!'
    : 'Get a free extra bottle to keep going!';
  $('btn-reward-yes').textContent = isHint ? 'FREE HINT' : 'FREE BOTTLE';
  track('reward_offered', { level: state.levelDef.level, reward: kind });
  Popups.show('overlay-reward');
}

function takeFreeHelp() {
  const kind = pendingHelp;
  pendingHelp = null;
  Popups.hide('overlay-reward');
  if (!kind || !state) return;
  offerReward(() => {
    track('reward_taken', { level: state.levelDef.level, reward: kind });
    audio.buttonClick();
    if (kind === 'hint') showHint();
    else if (!state.powerFlags.extraBottleUsed) addExtraBottle();
  });
}

function resolveColorVisionPick(idx) {
  state.colorVisionPickMode = false;
  const bottle = state.bottles[idx];
  if (bottle.length === 0) {
    Popups.toast('That bottle is empty — pick one with magic in it');
    return;
  }
  const color = bottle[bottle.length - 1];
  bottleEls.forEach((el, i) => {
    const has = state.bottles[i].includes(color);
    BV.setColorVisionGlow(el, has);
  });
  setTimeout(() => bottleEls.forEach((el) => BV.setColorVisionGlow(el, false)), 2600);
}

// ---------- Level complete ----------

const PRAISE = ['Magical!', 'Brilliant!', 'Spellbinding!', 'Amazing!', 'Perfect!'];

const DAILY_BONUS = 100;

// Records a Daily Puzzle win. Coins and streak count once per day; replays only improve the best.
function recordDailyResult(moves) {
  const dp = save.dailyPuzzle;
  const key = state.levelDef.daily;
  const firstToday = dp.lastDoneKey !== key;
  if (firstToday) {
    const y = new Date();
    y.setDate(y.getDate() - 1);
    dp.streak = dp.lastDoneKey === todayKey(y) ? (dp.streak || 0) + 1 : 1;
    dp.bestStreak = Math.max(dp.bestStreak || 0, dp.streak);
    dp.lastDoneKey = key;
    save.stats.dailyWon = (save.stats.dailyWon || 0) + 1;
  }
  const prevBest = dp.todayBest && dp.todayBest.key === key ? dp.todayBest.moves : Infinity;
  dp.todayBest = { key, moves: Math.min(prevBest, moves) };
  writeSave(save);
  return firstToday;
}

function onLevelSolved() {
  BV.playVictoryHop(bottleEls);

  const { level, parMoves, mystery } = state.levelDef;
  const daily = state.mode === 'daily';
  const stars = starsForMoves(state.movesCount, parMoves, mystery);
  let coinsEarned = Popups.computeCoinsEarned(stars);
  if (mystery) save.stats.mysteryWon = (save.stats.mysteryWon || 0) + 1;
  if (!state.usedHelp) save.stats.cleanWins = (save.stats.cleanWins || 0) + 1;
  let bestMoves;
  if (daily) {
    const firstToday = recordDailyResult(state.movesCount);
    coinsEarned = firstToday ? coinsEarned + DAILY_BONUS : 0; // daily coins pay out once a day
    bestMoves = save.dailyPuzzle.todayBest.moves;
    track('daily_complete', { day: state.levelDef.daily, moves: state.movesCount, stars });
  } else {
    recordLevelResult(save, level, stars, state.movesCount);
    bestMoves = save.completedLevels[level].bestMoves;
    track('level_complete', { level, moves: state.movesCount, stars });
  }
  addCoins(save, coinsEarned);
  lastResult = { level, moves: state.movesCount, stars, daily };
  updateCoinsDisplays();

  const word = stars === 3 ? (Math.random() < 0.5 ? 'Perfect!' : 'Magical!') : PRAISE[Math.floor(Math.random() * PRAISE.length)];
  setTimeout(() => {
    audio.levelComplete();
    Popups.showWinBurst(word);
    BV.confettiCannon($('confetti-layer'));
  }, 450);
  setTimeout(() => {
    Popups.hideWinBurst();
    Popups.renderLevelComplete({
      stars, moves: state.movesCount, best: bestMoves, coins: coinsEarned,
      title: daily ? 'DAILY SOLVED!' : 'LEVEL COMPLETE!',
      note: daily ? `🔥 Daily streak: ${save.dailyPuzzle.streak} day${save.dailyPuzzle.streak === 1 ? '' : 's'}` : '',
      nextLabel: daily ? 'DONE' : 'NEXT',
      onLetter: (i) => audio.letterPop(i),
      onStar: (i) => audio.starLand(i),
      onTick: () => audio.tick(),
    });
  }, 2100);
  setTimeout(awardTrophies, 3600);
}

// ---------- Share ----------

const GAME_URL = 'https://stratos.games/play/im-mohua-liza/';

function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).then(() => true, () => legacyCopy(text));
  }
  return Promise.resolve(legacyCopy(text));
}

function legacyCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove();
  return ok;
}

async function shareResult() {
  if (!lastResult) return;
  audio.buttonClick();
  const { level, moves, stars, daily } = lastResult;
  const text = daily
    ? `I solved today's Magic Shot Daily Puzzle in ${moves} moves! Daily streak: ${save.dailyPuzzle.streak}. Can you beat me?`
    : `I beat level ${level} of Magic Shot in ${moves} moves with ${stars} star${stars === 1 ? '' : 's'}! Can you beat me?`;
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Magic Shot', text, url: GAME_URL });
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return; // player closed the share sheet
    }
  }
  const ok = await copyText(`${text} ${GAME_URL}`);
  Popups.toast(ok ? 'Copied! Paste it to a friend' : 'Could not copy, try again');
}

// ---------- Settings ----------

function openSettings() {
  Popups.applySettingsToggles(save);
  Popups.show('overlay-settings');
}

function toggleMusic() {
  save.settings.music = !save.settings.music;
  audio.setMusic(save.settings.music);
  Popups.applySettingsToggles(save);
  writeSave(save);
}

function toggleSfx() {
  save.settings.sfx = !save.settings.sfx;
  audio.setSfx(save.settings.sfx);
  Popups.applySettingsToggles(save);
  writeSave(save);
}

function handleResetProgress() {
  const btn = $('btn-reset-progress');
  if (!confirmingReset) {
    confirmingReset = true;
    btn.textContent = 'Tap again to confirm';
    resetConfirmTimer = setTimeout(() => {
      confirmingReset = false;
      btn.textContent = 'Reset Progress';
    }, 3000);
    return;
  }
  clearTimeout(resetConfirmTimer);
  confirmingReset = false;
  btn.textContent = 'Reset Progress';
  save = defaultSave();
  writeSave(save);
  applyStyles(save);
  Popups.hide('overlay-settings');
  updateCoinsDisplays();
  Popups.toast('Progress reset');
  goToMenu();
}

// ---------- Daily reward ----------

function openDaily() {
  Popups.renderDailyChest(save);
  Popups.show('overlay-daily');
}

function claimDaily() {
  const today = new Date().toDateString();
  if (save.dailyReward.lastClaimISO === today) return;
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const wasConsecutive = save.dailyReward.lastClaimISO === yesterday.toDateString();
  const newCount = wasConsecutive ? (save.dailyReward.streak || 0) + 1 : 1;
  save.dailyReward.streak = newCount;
  save.dailyReward.lastClaimISO = today;
  const dayIdx = (newCount - 1) % 7;
  const coins = REWARDS.dailyByStreakDay[dayIdx];
  addCoins(save, coins);
  writeSave(save);
  audio.coin();
  updateCoinsDisplays();
  Popups.renderDailyChest(save);
  Popups.toast(`+${coins} coins claimed!`);
  setTimeout(awardTrophies, 1900);
}

// ---------- Styles (bottle shapes + colour sets) ----------

function styleBadge(item, st, key) {
  if (st[key] === item.id) return '<span class="style-badge using">Using ✓</span>';
  if (st.owned.includes(item.id)) return '<span class="style-badge owned">Tap to use</span>';
  return `<span class="style-badge price"><span class="coin-dot"></span>${item.price}</span>`;
}

function bottlePreview(id) {
  const slots = ['FIRE', 'OCEAN', 'NATURE', 'LIGHTNING']
    .map((c) => {
      const info = colorInfo(c);
      return `<div class="liquid-slot filled" style="background:linear-gradient(135deg, ${info.light}, ${info.base})"></div>`;
    })
    .join('');
  return `<div class="style-preview bottle-${id}"><div class="bottle"><div class="bottle-neck"></div><div class="bottle-body">${slots}</div></div></div>`;
}

function colorsPreview(set) {
  const dots = Object.values(set.colors)
    .map((c) => `<span class="swatch" style="background:linear-gradient(135deg, ${c[1]}, ${c[0]})"></span>`)
    .join('');
  return `<div class="swatches">${dots}</div>`;
}

function renderStyles() {
  const st = ensureStyles(save);
  $('styles-coins').textContent = save.coins;
  const fill = (el, items, kind, key, preview) => {
    el.innerHTML = '';
    items.forEach((item) => {
      const card = document.createElement('button');
      card.className = 'style-card' + (st[key] === item.id ? ' active' : '');
      card.innerHTML = `${preview(item)}<span class="style-name">${item.name}</span>${styleBadge(item, st, key)}`;
      card.addEventListener('click', () => pickStyle(kind, item.id));
      el.appendChild(card);
    });
  };
  fill($('styles-bottles'), BOTTLE_STYLES, 'bottle', 'bottle', (it) => bottlePreview(it.id));
  fill($('styles-colors'), COLOR_SETS, 'colors', 'colors', colorsPreview);
}

function openStyles() {
  renderStyles();
  Popups.show('overlay-styles');
}

function pickStyle(kind, id) {
  const st = ensureStyles(save);
  const item = findItem(kind, id);
  if (!st.owned.includes(id)) {
    if (!spendCoins(save, item.price)) {
      audio.invalid();
      Popups.toast(`You need ${item.price - save.coins} more coins`);
      return;
    }
    st.owned.push(id);
    audio.coin();
    Popups.toast(`${item.name} unlocked!`);
    setTimeout(awardTrophies, 1900);
  } else {
    audio.buttonClick();
  }
  if (kind === 'bottle') st.bottle = id;
  else st.colors = id;
  writeSave(save);
  applyStyles(save);
  updateCoinsDisplays();
  renderStyles();
}

// ---------- Trophies ----------

function updateTrophyBadge() {
  $('trophy-count').textContent = `${save.trophies.length}/${TROPHIES.length}`;
}

function openTrophies() {
  const list = $('trophies-list');
  list.innerHTML = '';
  TROPHIES.forEach((t) => {
    const { earned, value } = trophyProgress(save, t);
    const row = document.createElement('div');
    row.className = 'trophy-row' + (earned ? ' earned' : '');
    row.innerHTML = `
      <span class="trophy-icon">${t.icon}</span>
      <div class="trophy-info">
        <span class="trophy-name">${t.name}</span>
        <span class="trophy-desc">${t.desc}</span>
        <div class="trophy-bar"><div style="width:${(value / t.goal) * 100}%"></div></div>
      </div>
      <span class="trophy-reward">${earned ? '✓' : `${value}/${t.goal}<b>+${t.reward}</b>`}</span>`;
    list.appendChild(row);
  });
  $('trophies-summary').textContent = `${save.trophies.length} of ${TROPHIES.length} earned`;
  Popups.show('overlay-trophies');
}

// ---------- Daily Puzzle button ----------

function updateDailyButton() {
  const done = save.dailyPuzzle.lastDoneKey === todayKey();
  const streak = save.dailyPuzzle.streak || 0;
  $('daily-puzzle-sub').textContent = done
    ? `Solved today ✓  •  🔥 ${streak} day streak`
    : `New puzzle every day  •  +${DAILY_BONUS} coins`;
  $('btn-daily-puzzle').classList.toggle('done', done);
}

// ---------- How to Play intro (new players) ----------

function openIntro() {
  Popups.show('overlay-intro');
  // Wait for the popup's grow-in so the scene measures its bottles at full size.
  setTimeout(() => startIntro($('intro-stage'), $('intro-caption'), $('intro-dots')), 400);
}

function closeIntro(play) {
  Popups.hide('overlay-intro');
  stopIntro($('intro-stage'));
  save.introSeen = true;
  writeSave(save);
  if (play) {
    audio.unlock();
    audio.buttonClick();
    startLevel(1);
  }
}

// ---------- Wiring ----------

export function init() {
  $('btn-play').addEventListener('click', () => { audio.unlock(); audio.buttonClick(); goToMap(); });
  $('btn-daily').addEventListener('click', () => { audio.unlock(); openDaily(); });
  $('btn-settings-menu').addEventListener('click', openSettings);
  $('btn-styles').addEventListener('click', () => { audio.unlock(); audio.buttonClick(); openStyles(); });
  $('btn-styles-close').addEventListener('click', () => Popups.hide('overlay-styles'));
  $('btn-daily-puzzle').addEventListener('click', () => { audio.unlock(); audio.buttonClick(); startDaily(); });
  $('btn-trophies').addEventListener('click', () => { audio.unlock(); audio.buttonClick(); openTrophies(); });
  $('btn-trophies-close').addEventListener('click', () => Popups.hide('overlay-trophies'));
  $('btn-intro-skip').addEventListener('click', () => closeIntro(false));
  $('btn-intro-play').addEventListener('click', () => closeIntro(true));
  $('btn-mystery-ok').addEventListener('click', () => {
    save.mysterySeen = true;
    writeSave(save);
    Popups.hide('overlay-mystery');
  });

  $('btn-map-back').addEventListener('click', goToMenu);
  $('btn-settings-map').addEventListener('click', openSettings);

  $('btn-game-back').addEventListener('click', () => (state && state.mode === 'daily' ? goToMenu() : goToMap()));
  $('btn-settings-game').addEventListener('click', openSettings);

  $('btn-undo').addEventListener('click', undo);
  $('btn-hint').addEventListener('click', useHint);
  $('btn-restart').addEventListener('click', openRestartConfirm);
  $('btn-restart-cancel').addEventListener('click', () => Popups.hide('overlay-restart'));
  $('btn-restart-confirm').addEventListener('click', confirmRestart);
  $('btn-power').addEventListener('click', openPowersMenu);
  $('btn-powers-close').addEventListener('click', () => Popups.hide('overlay-powers'));

  $('btn-share').addEventListener('click', shareResult);
  $('btn-reward-yes').addEventListener('click', takeFreeHelp);
  $('btn-reward-no').addEventListener('click', () => { pendingHelp = null; Popups.hide('overlay-reward'); });
  $('btn-replay').addEventListener('click', () => {
    Popups.hide('overlay-complete');
    if (state.mode === 'daily') startDaily();
    else startLevel(state.levelDef.level);
  });
  $('btn-next').addEventListener('click', () => {
    Popups.hide('overlay-complete');
    if (state.mode === 'daily') goToMenu();
    else startLevel(state.levelDef.level + 1);
  });

  $('btn-settings-close').addEventListener('click', () => Popups.hide('overlay-settings'));
  $('toggle-music').addEventListener('click', toggleMusic);
  $('toggle-sfx').addEventListener('click', toggleSfx);
  $('btn-reset-progress').addEventListener('click', handleResetProgress);

  $('btn-daily-close').addEventListener('click', () => Popups.hide('overlay-daily'));
  $('btn-daily-claim').addEventListener('click', claimDaily);

  window.addEventListener('resize', () => tutorial.reposition());

  audio.setMusic(save.settings.music);
  audio.setSfx(save.settings.sfx);
  applyStyles(save);

  goToMenu();
  // Brand-new players see the animated How to Play first.
  if (!save.introSeen && Object.keys(save.completedLevels).length === 0) openIntro();
  // Players who already have progress get the trophies they've earned.
  setTimeout(awardTrophies, 600);
}
