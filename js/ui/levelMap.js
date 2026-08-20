import { worldNameForLevel, WORLDS } from '../core/levelGenerator.js';

function worldLabel(level) {
  const cycle = Math.floor((level - 1) / (WORLDS.length * 10));
  const name = worldNameForLevel(level);
  return cycle > 0 ? `${name} ${toRoman(cycle + 1)}` : name;
}

function toRoman(n) {
  const map = ['', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
  return map[n] || `x${n}`;
}

export function renderLevelMap(container, save, onSelectLevel) {
  container.innerHTML = '';
  const visibleUpTo = Math.max(save.highestUnlocked + 14, 30);
  let lastWorld = null;
  let path = null;

  for (let level = 1; level <= visibleUpTo; level++) {
    const world = worldLabel(level);
    if (world !== lastWorld) {
      const header = document.createElement('div');
      header.className = 'world-header';
      header.innerHTML = `<h3>${world}</h3>`;
      container.appendChild(header);
      path = document.createElement('div');
      path.className = 'node-path';
      container.appendChild(path);
      lastWorld = world;
    }

    if (level > 1) {
      const connector = document.createElement('div');
      connector.className = 'node-connector';
      if (level - 1 <= save.highestUnlocked) connector.classList.add('done');
      path.appendChild(connector);
    }

    const wrap = document.createElement('div');
    wrap.className = 'level-node-wrap';

    const node = document.createElement('button');
    node.className = 'level-node';
    node.textContent = String(level);

    const locked = level > save.highestUnlocked;
    const completed = !!save.completedLevels[level];
    const current = level === save.highestUnlocked;

    if (locked) node.classList.add('locked');
    if (completed) node.classList.add('completed');
    if (current && !completed) node.classList.add('current');
    if (locked) node.innerHTML = '🔒';

    if (!locked) node.addEventListener('click', () => onSelectLevel(level));

    const stars = document.createElement('div');
    stars.className = 'node-stars';
    if (completed) stars.textContent = '★'.repeat(save.completedLevels[level].stars);

    wrap.appendChild(node);
    wrap.appendChild(stars);
    path.appendChild(wrap);
  }

  // Auto-scroll near the player's current frontier level.
  requestAnimationFrame(() => {
    const target = container.querySelector('.level-node.current')?.closest('.level-node-wrap');
    if (target) target.scrollIntoView({ block: 'center' });
  });
}
