// 4. Quiz express (docs/jeux.md) : un mélange de Q1 à Q7 sur toutes les lignes, 60 secondes.
// Q8 (fourchettes) n'en fait pas partie : elle est réservée à Focus ligne.
import type { GameConfig } from '../domain/session';

export const quizExpress = {
  id: 'quiz-express',
  mix: [
    { type: 'terminus-de-ligne', share: 15 },
    { type: 'ligne-du-terminus', share: 10 },
    { type: 'lignes-de-station', share: 20 },
    { type: 'station-entre-lignes', share: 15 },
    { type: 'station-suivante', share: 20 },
    { type: 'intrus', share: 10 },
    { type: 'plus-grosse-correspondance', share: 10 },
  ],
  // Une réserve : personne ne répond à 60 questions en 60 secondes.
  questionCount: 60,
  modes: ['choix', 'saisie'],
  timeLimit: 60,
  scoring: 'count',
} as const satisfies GameConfig;
