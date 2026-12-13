// 6. Défi du jour (docs/jeux.md) : 5 questions, les mêmes pour tout le monde le même jour,
// de la plus simple à la plus dure. Toujours en Choix, sur le Métro seul (QuizScreen).
import type { GameConfig } from '../domain/session';

export const defiDuJour = {
  id: 'defi-du-jour',
  mix: [
    { type: 'ligne-du-terminus', share: 1 },
    { type: 'lignes-de-station', share: 1 },
    { type: 'station-entre-lignes', share: 1 },
    { type: 'station-suivante', share: 1 },
    { type: 'intrus', share: 1 },
  ],
  questionCount: 5,
  modes: ['choix'],
  daily: true,
} as const satisfies GameConfig;
