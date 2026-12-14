// Texte partagé à la fin d'une partie (docs/jeux.md, Fin de partie). C'est le seul endroit
// où l'on utilise des emojis.

import type { Outcome } from './questions/types';
import { formatPoints } from './scoring';

const SQUARES: Record<Outcome, string> = { juste: '🟩', presque: '🟨', faux: '🟥' };

/**
 * Prochain arrêt · Terminus
 * 8,5/10 · série de 5 jours
 * 🟩🟩🟨🟩🟥🟩🟩🟩🟩🟩
 * https://<adresse du jeu>
 */
export function shareText(params: {
  gameName: string;
  score: number;
  total: number;
  streak: number;
  outcomes: readonly Outcome[];
  url: string;
  /** Remplace « 8,5/10 » : « 12 bonnes réponses en 60 s » (Quiz express). */
  scoreText?: string;
}): string {
  const { gameName, score, total, streak, outcomes, url, scoreText } = params;
  const days = `${streak} ${streak >= 2 ? 'jours' : 'jour'}`;
  return (
    [
      `Prochain arrêt · ${gameName}`,
      `${scoreText ?? `${formatPoints(score)}/${total}`} · série de ${days}`,
      outcomes.map((o) => SQUARES[o]).join(''),
      url,
    ]
      // Pas de ligne vide quand il n'y a aucun carré à montrer.
      .filter((line) => line !== '')
      .join('\n')
  );
}
