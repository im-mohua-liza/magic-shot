import { colorInfo } from '../core/colors.js';

// Builds the DOM for one bottle. Slots are always `capacity` deep; order is controlled
// via CSS `order` so index 0 (bottom of the stack) renders at the bottom visually.
export function createBottleElement(index, capacity) {
  const wrap = document.createElement('div');
  wrap.className = 'bottle-slot';

  const bottle = document.createElement('div');
  bottle.className = 'bottle';
  bottle.dataset.index = String(index);

  const neck = document.createElement('div');
  neck.className = 'bottle-neck';

  const body = document.createElement('div');
  body.className = 'bottle-body';

  for (let i = 0; i < capacity; i++) {
    const slot = document.createElement('div');
    slot.className = 'liquid-slot';
    slot.dataset.slot = String(i);
    slot.style.order = String(capacity - 1 - i);
    body.appendChild(slot);
  }

  bottle.appendChild(neck);
  bottle.appendChild(body);
  wrap.appendChild(bottle);
  return wrap;
}

export function renderBoard(container, bottles, capacity, onBottleClick) {
  container.innerHTML = '';
  const elements = bottles.map((_, i) => {
    const el = createBottleElement(i, capacity);
    el.querySelector('.bottle').addEventListener('click', () => onBottleClick(i));
    container.appendChild(el);
    return el.querySelector('.bottle');
  });
  bottles.forEach((b, i) => syncBottleSlots(elements[i], b, capacity));
  return elements;
}

// Sync the fill state of a bottle's slots to match its data, no animation.
export function syncBottleSlots(bottleEl, bottleData, capacity) {
  const slots = bottleEl.querySelectorAll('.liquid-slot');
  slots.forEach((slot, i) => {
    slot.classList.remove('pop-in', 'pop-out', 'top-surface');
    if (i < bottleData.length) {
      const info = colorInfo(bottleData[i]);
      slot.classList.add('filled');
      slot.style.background = `linear-gradient(135deg, ${info.light}, ${info.base})`;
      slot.style.color = info.glow;
      if (i === bottleData.length - 1) slot.classList.add('top-surface');
    } else {
      slot.classList.remove('filled');
      slot.style.background = 'transparent';
    }
  });
}

export function setSelected(bottleEl, on) {
  bottleEl.classList.toggle('selected', on);
}

export function shakeBottle(bottleEl) {
  bottleEl.classList.remove('shake');
  // Force reflow so the animation can restart if triggered twice quickly.
  void bottleEl.offsetWidth;
  bottleEl.classList.add('shake');
  setTimeout(() => bottleEl.classList.remove('shake'), 420);
}

export function setHintGlow(bottleEl, on) {
  bottleEl.classList.toggle('hint-glow', on);
}

export function setColorVisionGlow(bottleEl, on) {
  bottleEl.classList.toggle('color-vision-glow', on);
}

function rectCenter(rect) {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

// Plays the pour effect between two bottle elements, spawning a light stream + particles.
// Resolves after the visual effect completes; caller applies the actual state update.
export function playPourEffect(fromEl, toEl, colorId, durationMs = 420) {
  return new Promise((resolve) => {
    const info = colorInfo(colorId);
    const fromRect = fromEl.getBoundingClientRect();
    const toRect = toEl.getBoundingClientRect();
    const fromC = rectCenter(fromRect);
    const toC = rectCenter(toRect);

    const tiltDir = toC.x >= fromC.x ? 1 : -1;
    fromEl.style.transition = `transform ${durationMs * 0.35}ms ease`;
    fromEl.style.transform = `translateY(-16px) rotate(${tiltDir * 28}deg)`;

    const stream = document.createElement('div');
    stream.className = 'pour-stream';
    stream.style.color = info.glow;
    stream.style.background = `linear-gradient(180deg, ${info.light}, ${info.base})`;
    const dx = toC.x - fromC.x;
    const dy = Math.max(20, toC.y - fromC.y + 30);
    const length = Math.hypot(dx, dy);
    stream.style.height = '0px';
    stream.style.left = `${fromC.x - 4}px`;
    stream.style.top = `${fromC.y - 20}px`;
    stream.style.transform = `rotate(${Math.atan2(dx, dy) * (180 / Math.PI)}deg)`;
    document.body.appendChild(stream);

    requestAnimationFrame(() => {
      stream.style.transition = `height ${durationMs * 0.5}ms ease`;
      stream.style.height = `${length}px`;
    });

    const particleInterval = setInterval(() => spawnParticle(fromC, toC, info.glow), 45);

    setTimeout(() => {
      clearInterval(particleInterval);
      stream.remove();
      fromEl.style.transform = '';
      resolve();
    }, durationMs);
  });
}

function spawnParticle(from, to, color) {
  const p = document.createElement('div');
  p.className = 'particle';
  p.style.color = color;
  p.style.background = color;
  const t = Math.random();
  const x = from.x + (to.x - from.x) * t + (Math.random() * 10 - 5);
  const y = from.y + (to.y - from.y) * t + (Math.random() * 10 - 5);
  p.style.left = `${x}px`;
  p.style.top = `${y}px`;
  document.body.appendChild(p);
  p.animate(
    [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0.2)', opacity: 0 }],
    { duration: 380, easing: 'ease-out' }
  ).onfinish = () => p.remove();
}

export function popSlots(bottleEl, fromBottleData, toBottleData, capacity, isSource) {
  // After state update, animate only the slots that changed.
  syncBottleSlots(bottleEl, isSource ? fromBottleData : toBottleData, capacity);
}

export function celebrationBurst(container) {
  const colors = ['#ff8fe0', '#ffd93d', '#3ddc7a', '#2f8dff', '#b25bff', '#3de3f0'];
  for (let i = 0; i < 60; i++) {
    const c = document.createElement('div');
    c.className = 'confetto';
    c.style.left = `${Math.random() * 100}%`;
    c.style.background = colors[Math.floor(Math.random() * colors.length)];
    c.style.animationDuration = `${1.4 + Math.random() * 1.4}s`;
    c.style.animationDelay = `${Math.random() * 0.4}s`;
    container.appendChild(c);
    setTimeout(() => c.remove(), 3200);
  }
}
