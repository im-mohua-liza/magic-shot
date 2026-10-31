import { worldLabelForLevel, isMysteryLevel } from '../core/levelGenerator.js';

export function renderLevelMap(container, save, onSelectLevel) {
  container.innerHTML = '';
  const visibleUpTo = Math.max(save.highestUnlocked + 14, 30);
  let lastWorld = null;
  let path = null;

  for (let level = 1; level <= visibleUpTo; level++) {
    const world = worldLabelForLevel(level);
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
    if (isMysteryLevel(level)) {
      node.classList.add('mystery');
      node.title = 'Mystery level: hidden layers';
    }

    if (!locked) node.addEventListener('click', () => onSelectLevel(level));

    const stars = document.createElement('div');
    stars.className = 'node-stars';
    if (completed) stars.textContent = '★'.repeat(save.completedLevels[level].stars);

    wrap.appendChild(node);
    wrap.appendChild(stars);
    path.appendChild(wrap);
  }

  const more = document.createElement('div');
  more.className = 'map-more';
  more.textContent = 'More levels unlock as you play. They never run out!';
  container.appendChild(more);

  // Auto-scroll near the player's current frontier level.
  requestAnimationFrame(() => {
    const target = container.querySelector('.level-node.current')?.closest('.level-node-wrap');
    if (target) target.scrollIntoView({ block: 'center' });
  });
}
