import { colorInfo } from '../core/colors.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Builds the DOM for one bottle. Slots are always `capacity` deep; order is controlled
// via CSS `order` so index 0 (bottom of the stack) renders at the bottom visually.
export function createBottleElement(index, capacity) {
  const wrap = document.createElement('div');
  wrap.className = 'bottle-slot';

  const bottle = document.createElement('div');
  bottle.className = 'bottle';
  bottle.dataset.index = String(index);

  // Shown only when the bottle is finished (one colour, full).
  const cap = document.createElement('div');
  cap.className = 'bottle-cap';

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

  bottle.appendChild(cap);
  bottle.appendChild(neck);
  bottle.appendChild(body);
  wrap.appendChild(bottle);
  return wrap;
}

export function renderBoard(container, bottles, capacity, onBottleClick, hidden = []) {
  container.innerHTML = '';
  const elements = bottles.map((_, i) => {
    const el = createBottleElement(i, capacity);
    el.querySelector('.bottle').addEventListener('click', () => onBottleClick(i));
    container.appendChild(el);
    return el.querySelector('.bottle');
  });
  bottles.forEach((b, i) => syncBottleSlots(elements[i], b, capacity, hidden[i] || 0));
  return elements;
}

export function isBottleComplete(bottleData, capacity) {
  return bottleData.length === capacity && bottleData.every((c) => c === bottleData[0]);
}

// Sync the fill state of a bottle's slots to match its data, no animation.
// The bottom `hiddenCount` layers are mystery layers: shown as "?" until uncovered.
export function syncBottleSlots(bottleEl, bottleData, capacity, hiddenCount = 0) {
  const done = isBottleComplete(bottleData, capacity);
  bottleEl.classList.toggle('complete', done);
  if (done) bottleEl.querySelector('.bottle-cap').style.setProperty('--cap-glow', colorInfo(bottleData[0]).glow);

  const slots = bottleEl.querySelectorAll('.liquid-slot');
  slots.forEach((slot, i) => {
    slot.classList.remove('pop-in', 'pop-out', 'top-surface', 'mystery');
    if (i < hiddenCount && i < bottleData.length) {
      slot.classList.add('filled', 'mystery');
      slot.style.background = '';
      slot.style.color = '';
    } else if (i < bottleData.length) {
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

// A mystery layer flips over to show its colour, with a puff of sparkles.
export function playReveal(bottleEl, slotIndex, colorId) {
  const slot = bottleEl.querySelectorAll('.liquid-slot')[slotIndex];
  if (!slot || reduceMotion()) return;
  const info = colorInfo(colorId);
  slot.animate(
    [
      { transform: 'scaleX(0.1)', filter: 'brightness(2.2)' },
      { transform: 'scaleX(1.12)', filter: 'brightness(1.4)', offset: 0.6 },
      { transform: 'scaleX(1)', filter: 'brightness(1)' },
    ],
    { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' }
  );
  const r = slot.getBoundingClientRect();
  for (let i = 0; i < 8; i++) {
    const s = document.createElement('div');
    s.className = 'spark-star';
    s.style.left = `${r.left + r.width / 2}px`;
    s.style.top = `${r.top + r.height / 2}px`;
    s.style.color = i % 2 ? '#ffffff' : info.glow;
    document.body.appendChild(s);
    const a = (Math.PI * 2 * i) / 8;
    s.animate(
      [
        { transform: 'translate(-50%,-50%) scale(0.2)', opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * 30}px), calc(-50% + ${Math.sin(a) * 22}px)) scale(0.8) rotate(160deg)`, opacity: 0 },
      ],
      { duration: 520, easing: 'ease-out' }
    ).onfinish = () => s.remove();
  }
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

// ---------- Pour: bottle flies over, tips, liquid streams in ----------

// Where a bottle sits when it is not lifted or moved (its slot never moves).
function restingBox(bottleEl) {
  const slot = bottleEl.parentElement.getBoundingClientRect();
  const w = bottleEl.offsetWidth;
  const h = bottleEl.offsetHeight;
  return { left: slot.left + (slot.width - w) / 2, top: slot.top, w, h };
}

// Plays the whole pour: fly beside the target, tip, stream the liquid in level by level,
// then fly home. `onPoured` runs once the liquid has moved, so the game updates its state
// before the bottle flies back. `onStream(ms)` fires when liquid starts flowing (for sound).
export async function playPourEffect(fromEl, toEl, opts) {
  const { color, amount, fromLen, toLen, onPoured, onStream } = opts;
  const info = colorInfo(color);

  if (reduceMotion()) {
    onStream && onStream(300);
    if (onPoured) onPoured();
    return;
  }

  const fromBox = restingBox(fromEl);
  const toBox = restingBox(toEl);
  const fromC = { x: fromBox.left + fromBox.w / 2, y: fromBox.top + fromBox.h / 2 };
  const mouth = { x: toBox.left + toBox.w / 2, y: toBox.top - 26 };
  const dir = mouth.x >= fromC.x ? 1 : -1;
  const angle = dir * 74;
  const rad = (angle * Math.PI) / 180;
  const half = fromBox.h / 2;
  const centre = { x: mouth.x - half * Math.sin(rad), y: mouth.y + half * Math.cos(rad) };
  const dx = centre.x - fromC.x;
  const dy = centre.y - fromC.y;

  const slotWrap = fromEl.parentElement;
  slotWrap.classList.add('pouring');
  fromEl.classList.add('flying');

  const lifted = 'translate(0px, -18px) rotate(0deg)';
  const over = `translate(${dx}px, ${dy}px) rotate(${angle}deg)`;
  const flyOut = fromEl.animate(
    [
      { transform: lifted },
      { transform: `translate(${dx * 0.6}px, ${dy - 34}px) rotate(${angle * 0.35}deg)`, offset: 0.55 },
      { transform: over },
    ],
    { duration: 340, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' }
  );
  await flyOut.finished;

  // Stream from the mouth down to the liquid surface in the target.
  const pourMs = 300 + amount * 190;
  const toBody = toEl.querySelector('.bottle-body');
  const bodyRect = toBody.getBoundingClientRect();
  const capacity = toEl.querySelectorAll('.liquid-slot').length;
  const levelY = (len) => bodyRect.bottom - (bodyRect.height * len) / capacity;
  const stream = document.createElement('div');
  stream.className = 'pour-stream';
  stream.style.background = `linear-gradient(90deg, ${info.base}, ${info.light} 45%, ${info.base})`;
  stream.style.color = info.glow;
  stream.style.left = `${mouth.x - 3}px`;
  stream.style.top = `${mouth.y}px`;
  document.body.appendChild(stream);
  const startH = Math.max(10, levelY(toLen) - mouth.y);
  const endH = Math.max(10, levelY(toLen + amount) - mouth.y);
  stream.animate([{ height: '0px' }, { height: `${startH}px` }], { duration: 110, easing: 'ease-in', fill: 'forwards' });
  if (onStream) onStream(pourMs);

  // Levels move one unit at a time: target rises, source drains.
  const toSlots = toEl.querySelectorAll('.liquid-slot');
  const fromSlots = fromEl.querySelectorAll('.liquid-slot');
  const anims = [];
  const per = (pourMs - 110) / amount;
  for (let k = 0; k < amount; k++) {
    const t = toSlots[toLen + k];
    if (t) {
      t.style.background = `linear-gradient(135deg, ${info.light}, ${info.base})`;
      t.classList.add('filled');
      anims.push(t.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }],
        { duration: per, delay: 110 + k * per, easing: 'linear', fill: 'both' }));
    }
    const f = fromSlots[fromLen - 1 - k];
    if (f) {
      anims.push(f.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }],
        { duration: per, delay: 110 + k * per, easing: 'linear', fill: 'both' }));
    }
  }
  const streamFall = stream.animate([{ height: `${startH}px` }, { height: `${endH}px` }],
    { duration: pourMs - 110, delay: 110, easing: 'linear', fill: 'forwards' });

  const splashTimer = setInterval(() => {
    spawnBubble(toBody, info.light);
    spawnSplash(mouth.x, mouth.y + stream.offsetHeight, info.light);
  }, 70);

  await wait(pourMs);
  clearInterval(splashTimer);

  // The stream breaks off at the top and the last drops fall in.
  streamFall.commitStyles && streamFall.commitStyles();
  const cut = stream.animate(
    [{ transform: 'translateY(0)', opacity: 1 }, { transform: `translateY(${endH * 0.7}px)`, opacity: 0 }],
    { duration: 160, easing: 'ease-in', fill: 'forwards' }
  );
  cut.onfinish = () => stream.remove();

  if (onPoured) onPoured();
  anims.forEach((a) => a.cancel());

  const flyBack = fromEl.animate(
    [
      { transform: over },
      { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - 26}px) rotate(${angle * 0.2}deg)`, offset: 0.5 },
      { transform: 'translate(0px, 0px) rotate(0deg)' },
    ],
    { duration: 320, easing: 'cubic-bezier(.4,0,.3,1)' }
  );
  flyOut.cancel();
  await flyBack.finished;
  fromEl.classList.remove('flying');
  slotWrap.classList.remove('pouring');
  fromEl.animate([{ transform: 'scaleY(0.93)' }, { transform: 'scaleY(1)' }],
    { duration: 200, easing: 'cubic-bezier(.34,1.56,.64,1)' });
}

function spawnBubble(bodyEl, color) {
  const b = document.createElement('div');
  b.className = 'fizz';
  const size = 3 + Math.random() * 4;
  b.style.width = `${size}px`;
  b.style.height = `${size}px`;
  b.style.left = `${15 + Math.random() * 70}%`;
  b.style.bottom = `${Math.random() * 30}%`;
  b.style.borderColor = color;
  bodyEl.appendChild(b);
  b.animate(
    [
      { transform: 'translateY(0)', opacity: 0 },
      { opacity: 1, offset: 0.2 },
      { transform: `translateY(-${40 + Math.random() * 50}px)`, opacity: 0 },
    ],
    { duration: 650 + Math.random() * 300, easing: 'ease-out' }
  ).onfinish = () => b.remove();
}

function spawnSplash(x, y, color) {
  const p = document.createElement('div');
  p.className = 'particle';
  p.style.background = color;
  p.style.color = color;
  p.style.left = `${x}px`;
  p.style.top = `${y}px`;
  document.body.appendChild(p);
  const sx = (Math.random() - 0.5) * 36;
  p.animate(
    [
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${sx}px, -${10 + Math.random() * 16}px) scale(0.6)`, opacity: 0.9, offset: 0.5 },
      { transform: `translate(${sx * 1.4}px, 4px) scale(0.2)`, opacity: 0 },
    ],
    { duration: 360, easing: 'ease-out' }
  ).onfinish = () => p.remove();
}

// ---------- Selecting a bottle: a ring of light sweeps up it ----------

export function playSelectSwirl(bottleEl) {
  if (reduceMotion()) return;
  const sw = document.createElement('div');
  sw.className = 'select-swirl';
  sw.innerHTML = '<svg viewBox="0 0 100 40" preserveAspectRatio="none"><ellipse cx="50" cy="20" rx="46" ry="14" /></svg>';
  bottleEl.appendChild(sw);
  sw.animate(
    [
      { transform: 'translateY(60px) scale(0.9)', opacity: 0 },
      { opacity: 1, offset: 0.25 },
      { transform: 'translateY(-80px) scale(1.05)', opacity: 0 },
    ],
    { duration: 520, easing: 'ease-out' }
  ).onfinish = () => sw.remove();
}

// ---------- A bottle is finished: light sweep, cap pops on, sparkles, fizz ----------

export function playBottleComplete(bottleEl, colorId) {
  const info = colorInfo(colorId);
  bottleEl.classList.add('complete');
  const cap = bottleEl.querySelector('.bottle-cap');
  cap.style.setProperty('--cap-glow', info.glow);
  if (reduceMotion()) return;
  const body = bottleEl.querySelector('.bottle-body');

  const shine = document.createElement('div');
  shine.className = 'shine-sweep';
  body.appendChild(shine);
  shine.animate([{ transform: 'translateY(110%)' }, { transform: 'translateY(-120%)' }],
    { duration: 620, easing: 'ease-in-out' }).onfinish = () => shine.remove();

  cap.animate(
    [
      { transform: 'translate(-50%, -46px) scale(1.3)', opacity: 0 },
      { transform: 'translate(-50%, 3px) scale(1.1, 0.8)', opacity: 1, offset: 0.6 },
      { transform: 'translate(-50%, -4px) scale(1)', offset: 0.8 },
      { transform: 'translate(-50%, 0) scale(1)', opacity: 1 },
    ],
    { duration: 520, delay: 260, easing: 'ease-out', fill: 'backwards' }
  );

  const r = bottleEl.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + 6;
  setTimeout(() => {
    for (let i = 0; i < 14; i++) {
      const s = document.createElement('div');
      s.className = 'spark-star';
      s.style.left = `${cx}px`;
      s.style.top = `${cy}px`;
      s.style.color = i % 3 === 0 ? '#ffffff' : info.glow;
      document.body.appendChild(s);
      const a = (Math.PI * 2 * i) / 14 + Math.random() * 0.3;
      const d = 30 + Math.random() * 34;
      s.animate(
        [
          { transform: 'translate(-50%,-50%) scale(0.2) rotate(0deg)', opacity: 1 },
          { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d - 10}px)) scale(1) rotate(180deg)`, opacity: 1, offset: 0.6 },
          { transform: `translate(calc(-50% + ${Math.cos(a) * d * 1.2}px), calc(-50% + ${Math.sin(a) * d * 1.2 + 6}px)) scale(0.3) rotate(260deg)`, opacity: 0 },
        ],
        { duration: 700 + Math.random() * 250, easing: 'cubic-bezier(.2,.8,.3,1)' }
      ).onfinish = () => s.remove();
    }
  }, 560);

  let n = 0;
  const fizz = setInterval(() => {
    spawnBubble(body, 'rgba(255,255,255,0.85)');
    if (++n > 18) clearInterval(fizz);
  }, 60);

  body.animate(
    [{ boxShadow: `0 0 0 0 ${info.glow}` }, { boxShadow: `0 0 26px 8px ${info.glow}` }, { boxShadow: `0 0 0 0 ${info.glow}` }],
    { duration: 900, delay: 200, easing: 'ease-out' }
  );
}

// Every bottle hops in a wave when the level is solved.
export function playVictoryHop(bottleEls) {
  if (reduceMotion()) return;
  bottleEls.forEach((el, i) => {
    el.animate(
      [
        { transform: 'translateY(0)' },
        { transform: 'translateY(-22px) rotate(-4deg)', offset: 0.4 },
        { transform: 'translateY(0) scaleY(0.92)', offset: 0.75 },
        { transform: 'translateY(0)' },
      ],
      { duration: 520, delay: i * 70, easing: 'ease-out' }
    );
  });
}

// ---------- Confetti cannons (canvas; pieces fall with gravity and flutter) ----------

export function confettiCannon(layer) {
  if (reduceMotion()) return;
  const canvas = document.createElement('canvas');
  const rect = layer.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  canvas.className = 'confetti-canvas';
  layer.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const W = rect.width;
  const H = rect.height;
  const colors = ['#ff4f8b', '#ffd93d', '#3ddc7a', '#2f8dff', '#b25bff', '#3de3f0', '#ff8a3d', '#ffffff'];
  const bits = [];
  const shoot = (x, y, baseAngle, spread, n, speed) => {
    for (let i = 0; i < n; i++) {
      const a = baseAngle + (Math.random() - 0.5) * spread;
      const v = speed * (0.55 + Math.random() * 0.6);
      bits.push({
        x: x === null ? Math.random() * W : x, y: y - (x === null ? Math.random() * 120 : 0), vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        w: 6 + Math.random() * 6, h: 9 + Math.random() * 8,
        rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4,
        flip: Math.random() * 6.28, vf: 0.1 + Math.random() * 0.2,
        color: colors[(Math.random() * colors.length) | 0],
        round: Math.random() < 0.25,
      });
    }
  };
  shoot(W * 0.5, H * 0.34, -Math.PI / 2, Math.PI * 2, 70, 9);
  shoot(0, H * 0.82, -Math.PI / 3, 0.7, 55, 19);
  shoot(W, H * 0.82, (-Math.PI * 2) / 3, 0.7, 55, 19);
  setTimeout(() => shoot(null, -10, Math.PI / 2, 0.8, 70, 2), 380);

  const start = performance.now();
  let last = start;
  function frame(now) {
    const dt = Math.min(2, (now - last) / 16.7);
    last = now;
    ctx.clearRect(0, 0, W, H);
    const age = now - start;
    const fade = age > 3200 ? Math.max(0, 1 - (age - 3200) / 900) : 1;
    bits.forEach((b) => {
      b.vy += 0.32 * dt;
      b.vx *= 0.985;
      b.vy *= 0.985;
      if (b.vy > 3.2) b.vy = 3.2;
      b.x += (b.vx + Math.sin(b.flip) * 0.8) * dt;
      b.y += b.vy * dt;
      b.rot += b.vr * dt;
      b.flip += b.vf * dt;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);
      ctx.scale(1, Math.cos(b.flip));
      ctx.fillStyle = b.color;
      if (b.round) {
        ctx.beginPath();
        ctx.arc(0, 0, b.w / 2, 0, 6.28);
        ctx.fill();
      } else {
        ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      }
      ctx.restore();
    });
    if (fade > 0) requestAnimationFrame(frame);
    else canvas.remove();
  }
  requestAnimationFrame(frame);
}
