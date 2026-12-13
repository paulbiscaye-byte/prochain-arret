import { useMemo } from 'react';
import type { Line } from '../domain/network';
import { scopeNetwork } from '../domain/scope';
import { useNetwork } from '../state/network';
import { LinePill } from '../ui/LinePill';
import { ThemeToggle } from '../ui/ThemeToggle';
import './Home.css';

/** Écran d'accueil provisoire : le vrai accueil arrive en T3.2. */
export function Home() {
  const state = useNetwork();
  // Le réglage du réseau arrive en T3.2 : en attendant, l'accueil montre le métro.
  const lines = useMemo(
    () => (state.status === 'ready' ? scopeNetwork(state.network.network, 'base').lines : []),
    [state],
  );
  return <HomeView lines={lines} failed={state.status === 'error'} />;
}

interface HomeViewProps {
  lines: Line[];
  failed?: boolean;
}

export function HomeView({ lines, failed = false }: HomeViewProps) {
  return (
    <main className="home">
      <header className="home-bar">
        <h1 className="home-brand">
          <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
            <circle className="home-logo-disc" cx="15" cy="15" r="15" />
            <circle className="home-logo-ring" cx="15" cy="15" r="12" />
            <path className="home-logo-arrow" d="M9.5 15h10m-4.5-4.5 4.5 4.5-4.5 4.5" />
          </svg>
          Prochain arrêt
        </h1>
        <ThemeToggle />
      </header>

      {failed ? (
        <p className="home-note" role="alert">
          Impossible de charger le réseau. Vérifie ta connexion, puis recharge la page.
        </p>
      ) : (
        <ul className="home-lines" aria-label="Les lignes de métro" aria-busy={lines.length === 0}>
          {lines.map((line) => (
            <li key={line.id}>
              <LinePill
                label={line.label}
                color={line.color}
                textColor={line.textColor}
                size={54}
              />
            </li>
          ))}
        </ul>
      )}

      {!failed && <p className="home-note">Les jeux arrivent bientôt.</p>}
    </main>
  );
}
