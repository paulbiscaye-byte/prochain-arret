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

/** Les jeux du moteur de questions. */
export type QuizGameId = keyof typeof games;

/** La ligne (docs/jeux.md, 5) : pas un jeu du moteur de questions, mais un jeu de saisie libre. */
export const LINE_GAME_ID = 'la-ligne';

/** Tous les jeux, y compris La ligne : réglages mémorisés par jeu, cartes de l'accueil. */
export type GameId = QuizGameId | typeof LINE_GAME_ID;

export const gameIds = [...(Object.keys(games) as QuizGameId[]), LINE_GAME_ID] as GameId[];

export function isQuizGame(id: string): id is QuizGameId {
  return id in games;
}
