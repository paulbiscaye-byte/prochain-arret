// Réglages (docs/architecture.md, État persistant) : réseau, thème, vibrations, réglages par
// jeu. Les écrans lisent avec `useSettings` et modifient avec les fonctions ci-dessous.

import { useStore } from 'zustand';
import type { Scope } from '../domain/network';
import type { AnswerMode } from '../domain/questions/types';
import type { GameId } from '../games';
import type { Theme } from '../ui/applyTheme';
import type { Settings } from './persisted';
import { appStore, type AppStore } from './store';

export function useSettings(): Settings {
  return useStore(appStore, (s) => s.settings);
}

function update(store: AppStore, change: (s: Settings) => Settings): void {
  store.setState((state) => ({ settings: change(state.settings) }));
}

/** Le périmètre (Métro, ou + RER et tram). Verrouillé pendant une partie par l'écran. */
export function setScope(scope: Scope, store: AppStore = appStore): void {
  update(store, (s) => ({ ...s, scope }));
}

export function setTheme(theme: Theme, store: AppStore = appStore): void {
  update(store, (s) => ({ ...s, theme }));
}

export function setVibrations(vibrations: boolean, store: AppStore = appStore): void {
  update(store, (s) => ({ ...s, vibrations }));
}

/** Choix ou Saisie, mémorisé par jeu. */
export function setGameMode(game: GameId, mode: AnswerMode, store: AppStore = appStore): void {
  update(store, (s) => ({ ...s, games: { ...s.games, [game]: { ...s.games[game], mode } } }));
}

/** Ligne choisie pour un jeu (Focus ligne, La ligne). */
export function setGameLine(game: GameId, line: string, store: AppStore = appStore): void {
  update(store, (s) => ({ ...s, games: { ...s.games, [game]: { ...s.games[game], line } } }));
}
