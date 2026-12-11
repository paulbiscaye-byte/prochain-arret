export type Theme = 'jour' | 'nuit' | 'auto';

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
