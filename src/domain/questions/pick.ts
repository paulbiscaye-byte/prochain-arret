// Outils communs aux générateurs : tirage pondéré des sujets, choix des leurres.

import type { Rng } from '../rng';
import type { Station } from '../network';

/**
 * Tire un élément avec une probabilité proportionnelle à son poids. Les éléments de poids
 * nul ou négatif ne sont jamais tirés. `undefined` si aucun n'a de poids positif.
 */
export function weightedPick<T>(
  rng: Rng,
  items: readonly T[],
  weight: (item: T) => number,
): T | undefined {
  const weighted = items.map((item) => ({ item, w: weight(item) })).filter((x) => x.w > 0);
  const total = weighted.reduce((sum, x) => sum + x.w, 0);
  if (total <= 0) return undefined;
  let target = rng.next() * total;
  for (const x of weighted) {
    target -= x.w;
    if (target < 0) return x.item;
  }
  return weighted[weighted.length - 1].item;
}

/**
 * Essaie les sujets un par un, tirés selon leur poids, jusqu'à ce que `build` rende une
 * question. Un sujet qui ne donne rien de sûr est écarté et on en tire un autre.
 */
export function firstBuilt<T, Q>(
  rng: Rng,
  subjects: readonly T[],
  weight: (item: T) => number,
  build: (item: T) => Q | null,
): Q | null {
  let left = [...subjects];
  for (;;) {
    const subject = weightedPick(rng, left, weight);
    if (subject === undefined) return null;
    const built = build(subject);
    if (built !== null) return built;
    left = left.filter((s) => s !== subject);
  }
}

/**
 * Complète `chosen` avec des leurres pris dans les paliers, dans l'ordre de préférence,
 * mélangés à l'intérieur d'un palier, sans doublon. `null` s'il n'y en a pas assez.
 */
export function fillDecoys(
  rng: Rng,
  chosen: readonly string[],
  tiers: readonly (readonly string[])[],
  wanted: number,
): string[] | null {
  const taken = new Set(chosen);
  const decoys: string[] = [];
  for (const tier of tiers) {
    for (const id of rng.shuffle([...new Set(tier)])) {
      if (decoys.length === wanted) return decoys;
      if (taken.has(id)) continue;
      taken.add(id);
      decoys.push(id);
    }
  }
  return decoys.length === wanted ? decoys : null;
}

/** Vrai si deux stations portent le même nom : on ne les met pas côte à côte. */
export function hasDuplicateNames(stations: readonly Station[]): boolean {
  return new Set(stations.map((s) => s.name)).size !== stations.length;
}
