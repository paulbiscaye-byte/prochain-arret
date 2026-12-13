// Reconnaissance tolérante d'une saisie parmi des stations candidates
// (docs/architecture.md, Reconnaissance d'une saisie ; docs/jeux.md, 5. La ligne).

import type { Station } from './network';
import { normalize } from './normalize';

export type MatchResult =
  | { kind: 'exact' | 'corrige'; station: Station; typed: string }
  | { kind: 'ambigu'; stations: Station[] }
  | { kind: 'aucun' };

/** Fautes tolérées selon la longueur de la saisie normalisée (docs/jeux.md). */
export function maxTypos(length: number): number {
  if (length >= 10) return 2;
  if (length >= 5) return 1;
  return 0;
}

/** Distance de Damerau-Levenshtein (version « alignement optimal » : inversion de deux lettres voisines = 1). */
export function editDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, (_, i) =>
    Array.from({ length: cols }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, d[i - 2][j - 2] + 1);
      }
      d[i][j] = best;
    }
  }
  return d[rows - 1][cols - 1];
}

/**
 * Ordre : nom exact, puis alias, puis mots contenus dans un nom sans être un alias
 * (« villejuif » → ambigu), puis fautes de frappe avec un seul candidat à la distance
 * minimale. Plusieurs candidats au même niveau donnent « ambigu » : on ne choisit jamais
 * au hasard. La logique du jeu décide ensuite quoi faire du résultat.
 */
export function match(input: string, candidates: readonly Station[]): MatchResult {
  const typed = input;
  const text = normalize(input);
  if (text === '') return { kind: 'aucun' };

  const one = (stations: Station[], kind: 'exact' | 'corrige'): MatchResult | null => {
    if (stations.length === 1) return { kind, station: stations[0], typed };
    if (stations.length > 1) return { kind: 'ambigu', stations };
    return null;
  };

  const byName = candidates.filter((s) => normalize(s.name) === text);
  const byAlias = candidates.filter((s) => s.aliases.includes(text));
  // Mots qui figurent dans le nom d'au moins un candidat (« pantin » : Église de Pantin,
  // Porte de Pantin, Aubervilliers – Pantin – Quatre Chemins…).
  const byPart = candidates.filter((s) => ` ${normalize(s.name)} `.includes(` ${text} `));
  const exact = one(byName, 'exact') ?? one(byAlias, 'exact');
  if (exact) return exact;
  // Ces mots ne sont pas un alias : partagés ou trop courts. On demande de préciser,
  // même si un seul candidat les contient.
  if (byPart.length > 0) return { kind: 'ambigu', stations: byPart };

  const limit = maxTypos(text.length);
  if (limit === 0) return { kind: 'aucun' };
  let best = limit + 1;
  let closest: Station[] = [];
  for (const station of candidates) {
    const distance = Math.min(
      ...[normalize(station.name), ...station.aliases].map((form) => editDistance(text, form)),
    );
    if (distance > limit) continue;
    if (distance < best) {
      best = distance;
      closest = [station];
    } else if (distance === best) {
      closest.push(station);
    }
  }
  return one(closest, 'corrige') ?? { kind: 'aucun' };
}
