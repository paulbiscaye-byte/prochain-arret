// Petits textes communs aux composants (docs/design.md, Rédaction).

import type { Mode } from '../domain/network';
import type { Outcome } from '../domain/questions/types';
import { NBSP } from '../domain/questions/wording';
import { formatPoints } from '../domain/scoring';

/** Nom lu par les lecteurs d'écran : « Ligne 7 », « RER A », « Tram T3a ». */
export function lineName(label: string, mode: Mode = 'metro'): string {
  if (mode === 'rer') return `RER ${label}`;
  if (mode === 'tram') return `Tram ${label}`;
  return `Ligne ${label}`;
}

/** « 0 pt », « 1,5 pt », « 2,5 pts ». */
export function pointsLabel(points: number): string {
  return `${formatPoints(points)}${NBSP}${points >= 2 ? 'pts' : 'pt'}`;
}

/** « Juste ! », « Presque : 4 sur 5 », « Raté ». */
export function feedbackTitle(outcome: Outcome, found: number, total: number): string {
  if (outcome === 'juste') return `Juste${NBSP}!`;
  if (outcome === 'presque') return `Presque${NBSP}: ${found} sur ${total}`;
  return 'Raté';
}
