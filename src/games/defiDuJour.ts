// 6. Défi du jour (docs/jeux.md) : 5 questions, les mêmes pour tout le monde le même jour,
// de la plus simple à la plus dure. Toujours en Choix, sur le Métro seul (QuizScreen).
import { dailySeed } from '../domain/daily';
import { createRng } from '../domain/rng';
import type { ScopedNetwork } from '../domain/scope';
import { createSession, type GameConfig, type Session } from '../domain/session';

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

/** Le défi d'un jour : tiré avec la graine du jour, le même pour tous (réseau Métro). */
export function dailySession(net: ScopedNetwork, day: string): Session {
  return createSession({
    config: defiDuJour,
    net,
    mode: 'choix',
    rng: createRng(dailySeed(day)),
    mastery: {},
    day,
  });
}
