import { useEffect, useSyncExternalStore } from 'react';

export type Theme = 'jour' | 'nuit' | 'auto';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function systemIsDark(): boolean {
  return typeof matchMedia === 'function' && matchMedia(DARK_QUERY).matches;
}

function subscribeSystem(onChange: () => void): () => void {
  if (typeof matchMedia !== 'function') return () => {};
  const query = matchMedia(DARK_QUERY);
  query.addEventListener('change', onChange);
  // Le téléphone change souvent de mode pendant que l'appli est en arrière-plan : on relit
  // aussi au retour, au cas où l'événement ne serait pas arrivé.
  document.addEventListener('visibilitychange', onChange);
  return () => {
    query.removeEventListener('change', onChange);
    document.removeEventListener('visibilitychange', onChange);
  };
}

/** Vrai si le téléphone est en mode sombre ; réaffiche quand il change. */
export function useSystemDark(): boolean {
  return useSyncExternalStore(subscribeSystem, systemIsDark, () => false);
}

/** Le mode réellement affiché : en « Automatique », celui du téléphone. */
export function effectiveTheme(theme: Theme, systemDark: boolean): 'jour' | 'nuit' {
  if (theme !== 'auto') return theme;
  return systemDark ? 'nuit' : 'jour';
}

/** Applique le thème à <html> et accorde la couleur de la barre du navigateur. */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  if (theme === 'auto') {
    delete root.dataset.theme;
  } else {
    root.dataset.theme = theme;
  }

  // La couleur est lue sur la page pour n'être définie que dans tokens.css.
  const background = getComputedStyle(document.body).backgroundColor;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
}

/** Garde la page au thème choisi ; en « Automatique », suit aussi les changements du téléphone. */
export function useAppliedTheme(theme: Theme): void {
  // Le mode du téléphone fait partie des dépendances : en « Automatique », la couleur de la
  // barre est relue après chaque changement, une fois la page redessinée.
  const systemDark = useSystemDark();
  useEffect(() => {
    applyTheme(theme);
  }, [theme, systemDark]);
}
