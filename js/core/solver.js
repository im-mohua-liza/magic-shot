// Breadth-first solver used to (a) validate that generated levels are solvable,
// and (b) power the in-game Hint system by finding the next move of a shortest solution.
import { cloneBottles, isSolved, listLegalMoves, applyPour } from './pourLogic.js';

function canonicalKey(bottles) {
  // Bottles are visually distinct positions, but for search purposes two bottles
  // holding identical content are interchangeable — sorting merges those symmetric
  // states and keeps the search space small.
  return bottles.map((b) => b.join(',')).sort().join('|');
}

// Returns an array of moves [{from,to,amount,color}, ...] that solves the puzzle,
// or null if no solution was found within the search budget.
export function solve(bottles, capacity, { maxStates = 150000 } = {}) {
  const startKey = canonicalKey(bottles);
  if (isSolved(bottles, capacity)) return [];

  const visited = new Set([startKey]);
  let frontier = [{ bottles: cloneBottles(bottles), path: [] }];
  let statesExplored = 0;

  while (frontier.length > 0) {
    const nextFrontier = [];
    for (const node of frontier) {
      const moves = listLegalMoves(node.bottles, capacity);
      for (const move of moves) {
        const { bottles: nb } = applyPour(node.bottles, capacity, move.from, move.to);
        const key = canonicalKey(nb);
        if (visited.has(key)) continue;
        visited.add(key);
        statesExplored++;
        const path = node.path.concat([move]);
        if (isSolved(nb, capacity)) return path;
        if (statesExplored > maxStates) return null;
        nextFrontier.push({ bottles: nb, path });
      }
    }
    frontier = nextFrontier;
  }
  return null;
}

export function isSolvable(bottles, capacity, opts) {
  return solve(bottles, capacity, opts) !== null;
}

// Finds a single good next move for the Hint system: the first step of a shortest solution.
export function findHintMove(bottles, capacity) {
  const solution = solve(bottles, capacity, { maxStates: 150000 });
  if (!solution || solution.length === 0) return null;
  return solution[0];
}
