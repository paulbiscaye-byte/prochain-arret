// Progression (docs/architecture.md, État persistant) : maîtrise, records, série, parties.
// Elle n'est écrite qu'à la fin d'une partie terminée : une partie abandonnée ne compte pas.

import { useStore } from 'zustand';
import { recordFinishedGame, type Progress, type Session } from '../domain/session';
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

/** Remet la progression à zéro (l'écran demande confirmation avant). */
export function resetProgress(store: AppStore = appStore): void {
  store.setState({ progress: defaultProgress() });
}

/** Remplace la progression par celle d'un fichier de sauvegarde (l'écran demande avant). */
export function replaceProgress(progress: Progress, store: AppStore = appStore): void {
  store.setState({ progress });
}
