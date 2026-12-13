import { NBSP } from './questions/wording';

// Défi du jour (docs/jeux.md, 6. Défi du jour) : la même partie pour tout le monde le même
// jour. La graine vient de la date à Paris ; rien ne dépend du téléphone ni du joueur.

/** Graine du jour : FNV-1a 32 bits sur la date, ex. "2026-12-14". */
export function dailySeed(day: string): number {
  let hash = 0x811c9dc5;
  for (const char of `prochain-arret:defi:${day}`) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

/** « 14 décembre », « 1er janvier ». */
export function dayLabel(day: string): string {
  const [, month, date] = day.split('-').map(Number);
  return `${date === 1 ? '1er' : date}${NBSP}${MONTHS[month - 1]}`;
}
