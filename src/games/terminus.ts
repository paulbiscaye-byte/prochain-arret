// 1. Terminus (docs/jeux.md) : 70 % de Q1, 30 % de Q2, sur toutes les lignes du périmètre.
import type { GameConfig } from '../domain/session';

export const terminus = {
  id: 'terminus',
  mix: [
    { type: 'terminus-de-ligne', share: 70 },
    { type: 'ligne-du-terminus', share: 30 },
  ],
  questionCount: 10,
  modes: ['choix', 'saisie'],
} as const satisfies GameConfig;
