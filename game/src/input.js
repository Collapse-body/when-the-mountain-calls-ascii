// Keyboard mapping: one key press is one turn. Movement, encounter choices,
// herb, wait, restart. No mouse needed; the whole game is keyboard turns.

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
};

/** Translate a keydown into an action: {type:'move',dx,dy} | {type:'choice',n} | ... */
export function keyAction(event) {
  const key = event.key;
  if (['1', '2', '3', '4'].includes(key)) return { type: 'choice', n: Number(key) };
  if (key === 'H') return { type: 'herb' };
  if (key === '.') return { type: 'wait' };
  if (key === 'R') return { type: 'restart' };
  if (key === 'N') return { type: 'newSeed' };
  // Lowercase h is vi-left; uppercase H (shift) is the herb, shown in help.
  const move = MOVES[key] ?? MOVES[key.toLowerCase()];
  if (move && !(key === 'n')) return { type: 'move', dx: move[0], dy: move[1] };
  if (key === 'n') return { type: 'move', dx: 1, dy: 1 };
  return null;
}
