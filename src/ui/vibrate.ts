import type { Outcome } from '../domain/questions/types';

/**
 * Vibration après une réponse (docs/design.md, Mouvement) : 15 ms si juste, 2 × 30 ms si
 * faux, rien pour « presque ». Seul Android sait vibrer ; ailleurs, rien ne se passe.
 */
export function vibrateFor(outcome: Outcome, enabled: boolean): void {
  if (!enabled || typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
  if (outcome === 'juste') navigator.vibrate(15);
  else if (outcome === 'faux') navigator.vibrate([30, 60, 30]);
}
