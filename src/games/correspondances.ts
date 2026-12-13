// 2. Correspondances (docs/jeux.md) : 70 % de Q3, 30 % de Q4.
import type { GameConfig } from '../domain/session';

export const correspondances = {
  id: 'correspondances',
  mix: [
    { type: 'lignes-de-station', share: 70 },
    { type: 'station-entre-lignes', share: 30 },
  ],
  questionCount: 10,
  modes: ['choix', 'saisie'],
} as const satisfies GameConfig;
