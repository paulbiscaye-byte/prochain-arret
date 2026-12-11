import { useState } from 'react';
import { applyTheme } from '../ui/applyTheme';
import { LinePill } from '../ui/LinePill';
import { provisionalLines } from './provisionalLines';
import './Home.css';

const themes = [
  { id: 'jour', name: 'Jour' },
  { id: 'nuit', name: 'Nuit' },
] as const;

/** Écran d'accueil provisoire : le vrai accueil arrive en T3.2. */
export function Home() {
  const [theme, setTheme] = useState<'jour' | 'nuit'>('jour');

  function chooseTheme(next: 'jour' | 'nuit') {
    setTheme(next);
    applyTheme(next);
  }

  return (
    <main className="home">
      <h1 className="home-brand">
        <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
          <circle className="home-logo-disc" cx="15" cy="15" r="15" />
          <circle className="home-logo-ring" cx="15" cy="15" r="12" />
          <path className="home-logo-arrow" d="M9.5 15h10m-4.5-4.5 4.5 4.5-4.5 4.5" />
        </svg>
        Prochain arrêt
      </h1>

      <ul className="home-lines" aria-label="Les 16 lignes de métro">
        {provisionalLines.map((line) => (
          <li key={line.label}>
            <LinePill {...line} size={54} />
          </li>
        ))}
      </ul>

      <p className="home-note">Les jeux arrivent bientôt.</p>

      <div className="home-theme" role="group" aria-label="Thème">
        {themes.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            aria-pressed={theme === id}
            onClick={() => chooseTheme(id)}
          >
            {name}
          </button>
        ))}
      </div>
    </main>
  );
}
