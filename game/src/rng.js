// Seeded randomness: one seed always builds the same pass, quest and clue,
// which is what makes screenshot scenes and shared seeds repeatable.

export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const next = createRandom(seed);
  return {
    next,
    int(min, max) { return min + Math.floor(next() * (max - min + 1)); },
    pick(list) { return list[Math.floor(next() * list.length)]; },
    chance(p) { return next() < p; },
    shuffle(list) {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

const SEED_WORDS = ['FALCON', 'EMBER', 'JUNIPER', 'SLATE', 'MARMOT', 'CINDER', 'THISTLE', 'GRANITE', 'WILLOW', 'KESTREL'];

/** A short human seed label like FALCON-97; the number is the seed itself. */
export function seedLabel(seed) {
  const rng = makeRng(seed ^ 0x5eed);
  return `${rng.pick(SEED_WORDS)}-${seed}`;
}
