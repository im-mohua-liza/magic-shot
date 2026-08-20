// Pure game-logic functions for Magic Shot. No DOM, no side effects.
// A bottle is an array of color-id strings, index 0 = bottom layer, last = top layer.

export function cloneBottles(bottles) {
  return bottles.map((b) => b.slice());
}

export function topColor(bottle) {
  return bottle.length ? bottle[bottle.length - 1] : null;
}

// Count how many consecutive same-color units sit on top of a bottle.
export function topRunLength(bottle) {
  if (bottle.length === 0) return 0;
  const color = topColor(bottle);
  let count = 0;
  for (let i = bottle.length - 1; i >= 0; i--) {
    if (bottle[i] === color) count++;
    else break;
  }
  return count;
}

// Determine whether pouring from -> to is legal, and how many units would move.
// opts.ignoreColorMatch powers the Color Break ability: it waives the color-match
// rule for one pour (capacity and non-empty-source rules still apply).
export function evaluatePour(bottles, capacity, fromIdx, toIdx, opts = {}) {
  if (fromIdx === toIdx) return { valid: false, reason: 'same-bottle' };
  const from = bottles[fromIdx];
  const to = bottles[toIdx];
  if (!from || !to) return { valid: false, reason: 'bad-index' };
  if (from.length === 0) return { valid: false, reason: 'source-empty' };
  if (to.length >= capacity) return { valid: false, reason: 'dest-full' };

  const color = topColor(from);
  const destTop = topColor(to);
  if (destTop !== null && destTop !== color && !opts.ignoreColorMatch) {
    return { valid: false, reason: 'color-mismatch' };
  }

  const available = topRunLength(from);
  const room = capacity - to.length;
  // A Color Break pour onto a mismatched color always moves just the top unit,
  // since it can't merge into an existing run of a different color.
  const amount = destTop !== null && destTop !== color ? 1 : Math.min(available, room);
  if (amount <= 0 || amount > room) return { valid: false, reason: 'no-room' };

  return { valid: true, amount, color };
}

// Returns { bottles, amount, color } — new state after a legal pour.
// Throws if the move is not legal; callers should check evaluatePour first.
export function applyPour(bottles, capacity, fromIdx, toIdx, opts = {}) {
  const evalResult = evaluatePour(bottles, capacity, fromIdx, toIdx, opts);
  if (!evalResult.valid) {
    throw new Error('Illegal pour: ' + evalResult.reason);
  }
  const next = cloneBottles(bottles);
  const { amount, color } = evalResult;
  for (let i = 0; i < amount; i++) next[fromIdx].pop();
  for (let i = 0; i < amount; i++) next[toIdx].push(color);
  return { bottles: next, amount, color };
}

export function isBottleComplete(bottle, capacity) {
  if (bottle.length === 0) return true;
  if (bottle.length !== capacity) return false;
  return bottle.every((c) => c === bottle[0]);
}

export function isSolved(bottles, capacity) {
  return bottles.every((b) => isBottleComplete(b, capacity));
}

// Serialize a state to a compact string, used as a hash key by the solver.
export function serializeState(bottles) {
  return bottles.map((b) => b.join(',')).join('|');
}

export function listLegalMoves(bottles, capacity) {
  const moves = [];
  for (let i = 0; i < bottles.length; i++) {
    if (bottles[i].length === 0) continue;
    for (let j = 0; j < bottles.length; j++) {
      if (i === j) continue;
      const res = evaluatePour(bottles, capacity, i, j);
      if (res.valid) moves.push({ from: i, to: j, amount: res.amount, color: res.color });
    }
  }
  return moves;
}
