import { findHintMove } from '../core/solver.js';

// A short, mostly-visual tutorial: highlight the bottle to tap, then the bottle to pour
// into, and get out of the way as soon as the player performs one real move.
class Tutorial {
  constructor() {
    this.active = false;
    this.step = 'idle';
    this.expected = null; // { from, to }
    this.layer = document.getElementById('tutorial-layer');
  }

  start(levelDef, boardContainer, onComplete) {
    const move = findHintMove(levelDef.bottles, levelDef.capacity);
    if (!move) return false;
    this.expected = move;
    this.active = true;
    this.step = 'select';
    this.boardContainer = boardContainer;
    this.onComplete = onComplete;
    this.layer.style.display = 'block';
    this._render();
    return true;
  }

  stop() {
    this.active = false;
    this.layer.style.display = 'none';
    this.layer.innerHTML = '';
  }

  // Called by game.js after any bottle selection/move so the tutorial can advance.
  notify({ selectedIndex, lastMove }) {
    if (!this.active) return;
    if (this.step === 'select' && selectedIndex === this.expected.from) {
      this.step = 'pour';
      this._render();
    } else if (this.step === 'pour' && lastMove && lastMove.from === this.expected.from && lastMove.to === this.expected.to) {
      const cb = this.onComplete;
      this.stop();
      if (cb) cb();
    }
  }

  _render() {
    this.layer.innerHTML = '';
    const targetIndex = this.step === 'select' ? this.expected.from : this.expected.to;
    const bottleEls = this.boardContainer.querySelectorAll('.bottle');
    const el = bottleEls[targetIndex];
    if (!el) return;
    // #tutorial-layer is absolutely positioned inside #phone, but getBoundingClientRect()
    // is viewport-relative — subtract #phone's own offset to convert into its local space.
    const phoneRect = document.getElementById('phone').getBoundingClientRect();
    const bottleRect = el.getBoundingClientRect();
    const rect = {
      left: bottleRect.left - phoneRect.left,
      top: bottleRect.top - phoneRect.top,
      bottom: bottleRect.bottom - phoneRect.top,
      width: bottleRect.width,
      height: bottleRect.height,
    };

    const ring = document.createElement('div');
    ring.className = 'tutorial-ring';
    const pad = 14;
    ring.style.left = `${rect.left - pad}px`;
    ring.style.top = `${rect.top - pad}px`;
    ring.style.width = `${rect.width + pad * 2}px`;
    ring.style.height = `${rect.height + pad * 2}px`;
    this.layer.appendChild(ring);

    const hand = document.createElement('div');
    hand.className = 'tutorial-hand';
    hand.textContent = '👆';
    hand.style.left = `${rect.left + rect.width / 2 - 16}px`;
    hand.style.top = `${rect.bottom - 10}px`;
    this.layer.appendChild(hand);

    const caption = document.createElement('div');
    caption.className = 'tutorial-caption';
    caption.textContent = this.step === 'select'
      ? 'Tap the glowing bottle to select it'
      : 'Now tap this bottle to pour the magic!';
    this.layer.appendChild(caption);
  }

  reposition() {
    if (this.active) this._render();
  }
}

export const tutorial = new Tutorial();
