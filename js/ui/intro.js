// "How to Play" intro for brand-new players: a small looping scene, made with the real
// bottles and pour animation, where a hand plays a mini puzzle while captions explain it.
import * as BV from './bottleView.js';

const CAP = 4;
const STEPS = [
  'Tap a bottle to pick it up',
  'Colours must match: blue can’t go on red',
  'Tap a bottle with the same colour to pour',
  'Fill a bottle with one colour to close it',
  'Close every bottle to win!',
];

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const STOP = Symbol('stop');

let runId = 0;

export function startIntro(stage, captionEl, dotsEl) {
  const myRun = ++runId;
  const alive = () => myRun === runId;
  const pause = async (ms) => {
    await wait(ms);
    if (!alive()) throw STOP;
  };

  dotsEl.innerHTML = STEPS.map(() => '<span></span>').join('');
  const dots = [...dotsEl.children];
  const caption = (i) => {
    captionEl.classList.remove('show');
    void captionEl.offsetWidth;
    captionEl.textContent = `${i + 1}. ${STEPS[i]}`;
    captionEl.classList.add('show');
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
  };

  (async () => {
    try {
      while (alive()) await playOnce(stage, caption, pause);
    } catch (e) {
      if (e !== STOP) console.warn('Magic Shot intro stopped:', e);
    }
  })();
}

export function stopIntro(stage) {
  runId++;
  setTimeout(() => { if (stage) stage.innerHTML = ''; }, 300);
}

async function playOnce(stage, caption, pause) {
  // Mini puzzle: A = red, red, blue, blue (blue on top) · B = blue, blue · C = red, red
  const data = [['FIRE', 'FIRE', 'OCEAN', 'OCEAN'], ['OCEAN', 'OCEAN'], ['FIRE', 'FIRE']];
  stage.innerHTML = '';
  const els = data.map((b, i) => {
    const slot = BV.createBottleElement(i, CAP);
    stage.appendChild(slot);
    const el = slot.querySelector('.bottle');
    BV.syncBottleSlots(el, b, CAP);
    return el;
  });
  const hand = document.createElement('div');
  hand.className = 'intro-hand';
  hand.textContent = '👆';
  stage.appendChild(hand);

  const spot = (el) => {
    const s = stage.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { x: r.left - s.left + r.width / 2 - 14, y: r.bottom - s.top - 34 };
  };
  let at = { x: stage.clientWidth / 2, y: stage.clientHeight + 10 };
  hand.style.transform = `translate(${at.x}px, ${at.y}px)`;

  const moveTo = async (el) => {
    const to = spot(el);
    hand.animate(
      [{ transform: `translate(${at.x}px, ${at.y}px)` }, { transform: `translate(${to.x}px, ${to.y}px)` }],
      { duration: 650, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }
    );
    at = to;
    await pause(700);
  };
  const tap = async () => {
    hand.animate(
      [
        { transform: `translate(${at.x}px, ${at.y}px) scale(1)` },
        { transform: `translate(${at.x}px, ${at.y - 6}px) scale(0.82)`, offset: 0.4 },
        { transform: `translate(${at.x}px, ${at.y}px) scale(1)` },
      ],
      { duration: 300, easing: 'ease-out', fill: 'forwards' }
    );
    const ring = document.createElement('div');
    ring.className = 'intro-tap-ring';
    ring.style.left = `${at.x + 14}px`;
    ring.style.top = `${at.y + 4}px`;
    stage.appendChild(ring);
    ring.animate([{ transform: 'translate(-50%,-50%) scale(0.3)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 0 }],
      { duration: 500, easing: 'ease-out' }).onfinish = () => ring.remove();
    await pause(260);
  };
  const pour = async (from, to, amount) => {
    hand.style.opacity = '0';
    const color = data[from][data[from].length - 1];
    const fromLen = data[from].length;
    const toLen = data[to].length;
    await BV.playPourEffect(els[from], els[to], {
      color, amount, fromLen, toLen,
      onPoured: () => {
        for (let k = 0; k < amount; k++) data[to].push(data[from].pop());
        BV.syncBottleSlots(els[from], data[from], CAP);
        BV.syncBottleSlots(els[to], data[to], CAP);
        if (BV.isBottleComplete(data[to], CAP)) BV.playBottleComplete(els[to], data[to][0]);
      },
    });
    hand.style.opacity = '1';
  };

  // 1. Pick up A (blue on top)
  caption(0);
  await pause(500);
  await moveTo(els[0]);
  await tap();
  BV.setSelected(els[0], true);
  BV.playSelectSwirl(els[0]);
  await pause(1100);

  // 2. Wrong move: blue onto red shakes
  caption(1);
  await moveTo(els[2]);
  await tap();
  BV.setSelected(els[0], false);
  BV.shakeBottle(els[2]);
  const no = document.createElement('div');
  no.className = 'intro-no';
  no.textContent = '✕';
  els[2].appendChild(no);
  no.animate([{ transform: 'translate(-50%,-50%) scale(0.4)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.1)', opacity: 1, offset: 0.3 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }],
    { duration: 1300, easing: 'ease-out' }).onfinish = () => no.remove();
  await pause(1800);

  // 3. Blue onto blue pours: B fills up and gets its cap
  caption(2);
  await moveTo(els[0]);
  await tap();
  BV.setSelected(els[0], true);
  await pause(450);
  await moveTo(els[1]);
  await tap();
  BV.setSelected(els[0], false);
  await pour(0, 1, 2);
  await pause(1300);

  // 4. Red onto red: A fills up with red
  caption(3);
  await moveTo(els[2]);
  await tap();
  BV.setSelected(els[2], true);
  await pause(450);
  await moveTo(els[0]);
  await tap();
  BV.setSelected(els[2], false);
  await pour(2, 0, 2);
  await pause(1300);

  // 5. Solved
  caption(4);
  hand.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
  BV.playVictoryHop(els);
  await pause(2600);
}
