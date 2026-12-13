import { useState } from 'react';
import { useNavigate } from 'react-router';
import { NBSP } from '../domain/questions/wording';
import type { AnswerMode } from '../domain/questions/types';
import type { ScopedNetwork } from '../domain/scope';
import type { GameConfig } from '../domain/session';
import { games, type GameId } from '../games';
import { useProgress } from '../state/progress';
import { setGameLine, setGameMode, useSettings } from '../state/settings';
import { parisDay } from '../domain/streak';
import { gameScoreLabel, scoreLabel } from '../ui/labels';
import { PillGrid } from '../ui/PillGrid';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Sheet } from '../ui/Sheet';
import { dailyDone, gameInfo } from './gameInfo';
import './LaunchSheet.css';

const MODE_LABELS: Record<AnswerMode, string> = { choix: 'Choix', saisie: 'Saisie' };

interface LaunchSheetProps {
  /** Le jeu montré, gardé pendant la fermeture. */
  gameId: GameId;
  /** Le réseau dans le périmètre choisi (lignes à choisir), `null` pendant le chargement. */
  net: ScopedNetwork | null;
  open: boolean;
  onClose: () => void;
}

/**
 * Feuille de lancement (docs/jeux.md, Lancement d'un jeu) : nom, explication, record,
 * réglages du jeu mémorisés par jeu (Réponses ; Ligne pour Focus ligne), bouton « Jouer ».
 */
export function LaunchSheet({ gameId, net, open, onClose }: LaunchSheetProps) {
  const navigate = useNavigate();
  const settings = useSettings();
  const progress = useProgress();
  const { records } = progress;
  const info = gameInfo(gameId);
  const config: GameConfig = games[gameId];
  const saved = settings.games[gameId].line;
  // « Ma ligne » : la dernière ligne jouée, si elle est dans le périmètre.
  const myLine = saved && net?.line(saved) ? saved : undefined;
  // Ligne touchée dans cette ouverture ; sinon « Ma ligne » (même si le réseau arrive après).
  const [picked, setPicked] = useState<string | undefined>(undefined);
  const line = picked && net?.line(picked) ? picked : myLine;
  if (!info) return null;

  const perLine = config.perLine;
  const recordKey = perLine ? (line ? `${perLine.recordPrefix}:${line}` : undefined) : gameId;
  const record = recordKey ? records[recordKey] : undefined;
  const canPlay = !perLine || line !== undefined;
  // Défi du jour : déjà joué aujourd'hui ? On revoit alors l'écran de fin.
  const doneToday = config.daily ? dailyDone(progress, parisDay(new Date())) : undefined;

  const play = () => {
    if (perLine && line) setGameLine(gameId, line);
    void navigate(`/jeu/${gameId}`);
  };

  return (
    <Sheet open={open} onClose={onClose} title={info.name}>
      <p className="launch-sheet__text">{info.explanation}</p>
      {config.daily ? (
        <p className="launch-sheet__record">
          {doneToday === undefined
            ? 'Pas encore joué aujourd’hui.'
            : `Fait aujourd’hui${NBSP}: ${scoreLabel(doneToday, config.questionCount)}. Nouveau défi demain.`}
        </p>
      ) : (
        (!perLine || line) && (
          <p className="launch-sheet__record">
            {record
              ? `Record${NBSP}: ${gameScoreLabel(record.score, config)}`
              : 'Pas encore de record.'}
          </p>
        )
      )}
      {config.modes.length > 1 && (
        <div className="launch-sheet__setting">
          <p className="launch-sheet__label" aria-hidden="true">
            Réponses
          </p>
          <SegmentedControl
            label="Réponses"
            value={settings.games[gameId].mode}
            onChange={(mode) => setGameMode(gameId, mode)}
            options={config.modes.map((m) => ({ value: m, label: MODE_LABELS[m] }))}
          />
        </div>
      )}
      {perLine && net && <LinePicker net={net} myLine={myLine} picked={line} onPick={setPicked} />}
      <PrimaryButton onClick={play} disabled={!canPlay}>
        {!canPlay ? 'Choisis une ligne' : doneToday !== undefined ? 'Revoir mes réponses' : 'Jouer'}
      </PrimaryButton>
    </Sheet>
  );
}

interface LinePickerProps {
  net: ScopedNetwork;
  myLine?: string;
  picked?: string;
  onPick: (lineId: string) => void;
}

/** Choix de la ligne : « Ma ligne » en premier, puis toutes les autres dans l'ordre du réseau. */
function LinePicker({ net, myLine, picked, onPick }: LinePickerProps) {
  const states = picked ? { [picked]: 'selected' as const } : {};
  const mine = myLine ? net.lines.filter((l) => l.id === myLine) : [];
  const others = net.lines.filter((l) => l.id !== myLine);
  return (
    <>
      {mine.length > 0 && (
        <div className="launch-sheet__setting">
          <p className="launch-sheet__label" aria-hidden="true">
            Ma ligne
          </p>
          <PillGrid label="Ma ligne" lines={mine} states={states} onToggle={onPick} size={44} />
        </div>
      )}
      <div className="launch-sheet__setting">
        <p className="launch-sheet__label" aria-hidden="true">
          {mine.length > 0 ? 'Autres lignes' : 'Ligne'}
        </p>
        <PillGrid
          label={mine.length > 0 ? 'Autres lignes' : 'Ligne'}
          lines={others}
          states={states}
          onToggle={onPick}
          size={44}
        />
      </div>
    </>
  );
}
