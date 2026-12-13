// Les jeux du moteur de questions, par identifiant (docs/architecture.md, src/games/).
import type { GameConfig } from '../domain/session';
import { correspondances } from './correspondances';
import { defiDuJour } from './defiDuJour';
import { focusLigne } from './focusLigne';
import { quizExpress } from './quizExpress';
import { terminus } from './terminus';

export const games = {
  terminus,
  correspondances,
  'focus-ligne': focusLigne,
  'quiz-express': quizExpress,
  'defi-du-jour': defiDuJour,
} satisfies Record<string, GameConfig>;

export type GameId = keyof typeof games;

export const gameIds = Object.keys(games) as GameId[];
