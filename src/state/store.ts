// L'état enregistré de l'appli : réglages et progression, dans une seule clé de
// `localStorage` (docs/architecture.md, État persistant). Zustand l'écrit à chaque
// changement ; les écrans le modifient seulement en fin de question ou de partie.

import { createStore, type StoreApi } from 'zustand/vanilla';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import {
  PERSIST_VERSION,
  STORAGE_KEY,
  cleanPersisted,
  defaultProgress,
  defaultSettings,
  migratePersisted,
  type Persisted,
} from './persisted';

export type AppStore = StoreApi<Persisted>;

/** Crée le magasin. `storage` est injecté pour les tests ; l'appli utilise `localStorage`. */
export function createAppStore(storage: () => StateStorage): AppStore {
  return createStore<Persisted>()(
    persist((): Persisted => ({ settings: defaultSettings(), progress: defaultProgress() }), {
      name: STORAGE_KEY,
      version: PERSIST_VERSION,
      storage: createJSONStorage(storage),
      partialize: (s) => ({ settings: s.settings, progress: s.progress, league: s.league }),
      migrate: (raw, version) => migratePersisted(raw, version),
      // Toujours remis en ordre, même à la bonne version : le fichier peut avoir été abîmé.
      merge: (raw, current) => ({ ...current, ...cleanPersisted(raw) }),
    }),
  );
}

export const appStore = createAppStore(() => localStorage);
