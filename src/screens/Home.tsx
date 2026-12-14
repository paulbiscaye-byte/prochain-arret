import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import type { Scope } from '../domain/network';
import { masteredShare, progressRows } from '../domain/mastery';
import { hasExtendedLines, scopeNetwork, type ScopedNetwork } from '../domain/scope';
import { displayedStreak, parisDay } from '../domain/streak';
import type { GameId } from '../games';
import { useNetwork } from '../state/network';
import { useProgress } from '../state/progress';
import { setScope, useSettings } from '../state/settings';
import type { Progress } from '../domain/session';
import { GameCard } from '../ui/GameCard';
import { percentLabel, streakLabel } from '../ui/labels';
import { ProgressMap } from '../ui/ProgressMap';
import { SegmentedControl } from '../ui/SegmentedControl';
import { defiDuJour } from '../games/defiDuJour';
import { DailyPlate } from './DailyPlate';
import { gameList } from './gameInfo';
import { LaunchSheet } from './LaunchSheet';
import './Home.css';

/** Accueil (docs/jeux.md, Écrans et navigation ; maquette 1). */
export function Home() {
  const state = useNetwork();
  const { scope, games } = useSettings();
  const progress = useProgress();
  // `opened` compte les ouvertures : la feuille repart de zéro à chaque fois.
  const [sheet, setSheet] = useState<{ game: GameId; open: boolean; opened: number } | null>(null);

  const network = state.status === 'ready' ? state.network.network : null;
  const net = useMemo(() => (network ? scopeNetwork(network, scope) : null), [network, scope]);
  const metro = useMemo(() => (network ? scopeNetwork(network, 'base') : null), [network]);

  return (
    <>
      <HomeView
        net={net}
        failed={state.status === 'error'}
        progress={progress}
        today={parisDay(new Date())}
        scope={scope}
        extendedAvailable={network ? hasExtendedLines(network) : false}
        onScope={setScope}
        onOpenGame={(game) => setSheet({ game, open: true, opened: (sheet?.opened ?? 0) + 1 })}
        gameLine={(game) => games[game].line}
        metro={metro}
      />
      {sheet && (
        <LaunchSheet
          key={sheet.opened}
          gameId={sheet.game}
          net={net}
          open={sheet.open}
          onClose={() => setSheet({ ...sheet, open: false })}
        />
      )}
    </>
  );
}

interface HomeViewProps {
  /** Le réseau dans le périmètre choisi, `null` pendant le chargement. */
  net: ScopedNetwork | null;
  failed?: boolean;
  progress: Progress;
  /** Le jour à Paris, pour la série. */
  today: string;
  scope: Scope;
  extendedAvailable: boolean;
  onScope: (scope: Scope) => void;
  onOpenGame: (game: GameId) => void;
  /** Ligne choisie pour un jeu (Focus ligne, La ligne), pour son dessin. */
  gameLine?: (game: GameId) => string | undefined;
  /** Le réseau Métro, pour le Défi du jour (par défaut `net` s'il est déjà le Métro). */
  metro?: ScopedNetwork | null;
  /** Heure fixe pour la plaque du Défi du jour (tests) ; sinon elle suit l'heure réelle. */
  now?: Date;
}

export function HomeView({
  net,
  failed = false,
  progress,
  today,
  scope,
  extendedAvailable,
  onScope,
  onOpenGame,
  gameLine,
  metro: metroProp,
  now,
}: HomeViewProps) {
  const metro = metroProp ?? (net?.scope === 'base' ? net : null);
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
        <span className="home-streak">{streakLabel(displayedStreak(progress.streak, today))}</span>
      </header>

      {failed && (
        <p className="home-note" role="alert">
          Impossible de charger le réseau. Vérifie ta connexion, puis recharge la page.
        </p>
      )}

      {/* Le défi est le même pour tous : toujours tiré sur le Métro (docs/jeux.md, 6). */}
      {metro && <DailyPlate net={metro} progress={progress} initialNow={now} />}

      {net && <ProgressCard net={net} progress={progress} />}

      {!failed && (
        <SegmentedControl
          label="Réseau"
          value={scope}
          onChange={onScope}
          options={[
            { value: 'base', label: 'Métro' },
            { value: 'etendu', label: '+ RER et tram', disabled: !extendedAvailable },
          ]}
        />
      )}

      {net && (
        <nav className="home-games" aria-label="Les jeux">
          {/* Le Défi du jour a sa plaque en haut : il n'est pas dans la liste. */}
          {gameList
            .filter((game) => game.id !== defiDuJour.id)
            .map((game) => (
              <GameCard
                key={game.id}
                icon={game.icon(net, gameLine?.(game.id))}
                name={game.name}
                description={game.description}
                level={game.level}
                onClick={() => onOpenGame(game.id)}
              />
            ))}
        </nav>
      )}

      <footer className="home-footer">
        <Link to="/reglages" className="home-link">
          Réglages et À propos
        </Link>
      </footer>
    </main>
  );
}

function ProgressCard({ net, progress }: { net: ScopedNetwork; progress: Progress }) {
  const rows = progressRows(progress.mastery, net).map((row) => ({
    ...row,
    color: net.line(row.lineId)?.color ?? 'currentColor',
  }));
  // 38 colonnes au plus (la 7, la plus longue du métro) : le RER C passe sur deux rangées.
  const maxColumns = Math.max(
    ...net.lines.filter((l) => l.scope === 'base').map((l) => l.stationIds.length),
  );
  const share = masteredShare(progress.mastery, net);
  const total = net.stations.length;
  const mastered = Math.round(share * total);
  return (
    <section className="home-card" aria-label="Ta progression">
      <div className="home-card__head">
        <div>
          <p className="home-card__percent">{percentLabel(share)}</p>
          <p className="home-card__caption">
            {net.scope === 'base' ? 'du métro maîtrisé' : 'du réseau maîtrisé'}
          </p>
        </div>
        <p className="home-card__hint">
          Une rangée par ligne,
          <br />
          un point par station
        </p>
      </div>
      <ProgressMap rows={rows} mastered={mastered} total={total} maxColumns={maxColumns} />
    </section>
  );
}
