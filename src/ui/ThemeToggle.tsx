import { useState } from 'react';
import { applyTheme } from './applyTheme';
import './ThemeToggle.css';

/**
 * Petit bouton qui passe de Jour à Nuit et inversement (docs/design.md, Thèmes).
 * Il montre le mode où l'on va : la lune le jour, le soleil la nuit.
 * Le choix n'est pas encore mémorisé : il le sera avec les réglages (T3.2).
 */
export function ThemeToggle() {
  // index.html pose déjà data-theme="jour" : Jour est le mode par défaut.
  const [theme, setTheme] = useState<'jour' | 'nuit'>('jour');
  const next = theme === 'jour' ? 'nuit' : 'jour';

  function toggle() {
    setTheme(next);
    applyTheme(next);
  }

  const label = next === 'nuit' ? 'Passer en mode Nuit' : 'Passer en mode Jour';
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggle}
      aria-label={label}
      title={label}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
        {next === 'nuit' ? (
          <path d="M20 14.6A8.2 8.2 0 1 1 9.4 4a6.6 6.6 0 0 0 10.6 10.6z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
          </>
        )}
      </svg>
    </button>
  );
}
