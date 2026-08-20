// Metadata for the Magic Power system. Effects are applied by game.js since they need
// to mutate live puzzle state and history — this module is the balanced source of truth
// for what each power costs and does.
export const POWERS = {
  hint: {
    id: 'hint',
    name: 'Hint',
    description: 'Reveals a helpful next move.',
    cost: 25,
  },
  colorVision: {
    id: 'colorVision',
    name: 'Color Vision',
    description: 'Highlights every bottle that shares a color you pick.',
    cost: 15,
  },
  extraBottle: {
    id: 'extraBottle',
    name: 'Extra Bottle',
    description: 'Adds one temporary empty bottle to this level.',
    cost: 40,
    oncePerLevel: true,
  },
  magicUndo: {
    id: 'magicUndo',
    name: 'Magic Undo',
    description: 'Rewinds up to three of your last moves at once.',
    cost: 20,
  },
  colorBreak: {
    id: 'colorBreak',
    name: 'Color Break',
    description: 'Your next pour ignores the color-matching rule.',
    cost: 35,
    oncePerLevel: true,
  },
  magicShuffle: {
    id: 'magicShuffle',
    name: 'Magic Shuffle',
    description: 'Reshuffles the puzzle into a new, still-solvable layout.',
    cost: 30,
    oncePerLevel: true,
  },
};
