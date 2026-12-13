// 3. Focus ligne (docs/jeux.md) : 10 questions sur la ligne choisie. 1 Q1, 3 Q5, 2 Q6, 1 Q7,
// 2 Q3 sur des stations de la ligne, et 1 Q4 (A = la ligne choisie) ou Q8. Une Q7 impossible
// devient une Q5 (la plus grosse part, essayée en premier) ; en Saisie, Q6 et Q8 n'existent
// pas et sont remplacées de la même façon.
import type { GameConfig } from '../domain/session';

export const focusLigne = {
  id: 'focus-ligne',
  mix: [
    { type: 'terminus-de-ligne', share: 1 },
    { type: 'station-suivante', share: 3 },
    { type: 'intrus', share: 2 },
    { type: 'plus-grosse-correspondance', share: 1 },
    { type: 'lignes-de-station', share: 2 },
    { type: 'station-entre-lignes', share: 1, or: ['nombre-de-stations'] },
  ],
  questionCount: 10,
  modes: ['choix', 'saisie'],
  perLine: { recordPrefix: 'focus' },
} as const satisfies GameConfig;
