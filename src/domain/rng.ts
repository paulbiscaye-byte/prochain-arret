// Aléatoire reproductible (docs/architecture.md, Arborescence) : la même graine donne
// toujours la même suite. Les tests et, plus tard, le défi du jour en ont besoin.

export interface Rng {
  /** Nombre dans [0, 1). */
  next(): number;
  /** Entier dans [0, max). */
  int(max: number): number;
  /** Un élément au hasard d'une liste non vide. */
  pick<T>(items: readonly T[]): T;
  /** Copie mélangée de la liste (Fisher-Yates). */
  shuffle<T>(items: readonly T[]): T[];
}

/** Générateur mulberry32 : rapide, 32 bits, largement suffisant pour un jeu. */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (max: number): number => {
    if (!Number.isInteger(max) || max <= 0) throw new Error(`rng.int : max invalide (${max})`);
    return Math.floor(next() * max);
  };

  return {
    next,
    int,
    pick(items) {
      if (items.length === 0) throw new Error('rng.pick : liste vide');
      return items[int(items.length)];
    },
    shuffle(items) {
      const copy = [...items];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = int(i + 1);
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}
