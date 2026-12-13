// Progression (docs/architecture.md, État persistant) : maîtrise, records, série, parties.
// Elle n'est écrite qu'à la fin d'une partie terminée : une partie abandonnée ne compte pas.
// Seule exception : les réponses du défi du jour, gardées une à une (`saveDailyAnswers`).

import { useStore } from 'zustand';
import { recordLineGame, type LineGame } from '../domain/lineGame';
import { dailyResult, recordFinishedGame, type Progress, type Session } from '../domain/session';
import { parisDay } from '../domain/streak';
import { defaultProgress } from './persisted';
import { appStore, type AppStore } from './store';

export function useProgress(): Progress {
  return useStore(appStore, (s) => s.progress);
}

/** Enregistre une partie terminée. Rend `true` si c'est un nouveau record. */
export function saveFinishedGame(
  session: Session,
  now: Date = new Date(),
  store: AppStore = appStore,
): boolean {
  const { progress, newRecord } = recordFinishedGame(
    store.getState().progress,
    session,
    parisDay(now),
  );
  store.setState({ progress });
  return newRecord;
}

/** La ligne : enregistre une partie finie (tout trouvé, ou « Je sèche »). `true` si record. */
export function saveLineGame(
  game: LineGame,
  now: Date = new Date(),
  store: AppStore = appStore,
): boolean {
  const { progress, newRecord } = recordLineGame(store.getState().progress, game, parisDay(now));
  store.setState({ progress });
  return newRecord;
}

/**
 * Défi du jour : garde les réponses données jusque-là, après chaque réponse. Quitter puis
 * revenir reprend le défi là où il en était, sans pouvoir changer une réponse.
 */
export function saveDailyAnswers(session: Session, store: AppStore = appStore): void {
  const { progress } = store.getState();
  store.setState({ progress: { ...progress, daily: dailyResult(session, false) } });
}

/** Remet la progression à zéro (l'écran demande confirmation avant). */
export function resetProgress(store: AppStore = appStore): void {
  store.setState({ progress: defaultProgress() });
}

/** Remplace la progression par celle d'un fichier de sauvegarde (l'écran demande avant). */
export function replaceProgress(progress: Progress, store: AppStore = appStore): void {
  store.setState({ progress });
}
