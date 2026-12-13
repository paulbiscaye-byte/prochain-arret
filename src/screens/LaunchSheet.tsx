import { useState } from 'react';
import { useNavigate } from 'react-router';
import { NBSP } from '../domain/questions/wording';
import type { AnswerMode } from '../domain/questions/types';
import type { ScopedNetwork } from '../domain/scope';
import type { GameConfig } from '../domain/session';
import { clockLabel, lineRecordKey, lineScoreLabel } from '../domain/lineGame';
import { games, isQuizGame, type GameId } from '../games';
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
 * réglages du jeu mémorisés par jeu (Réponses ; Ligne pour Focus ligne et La ligne), bouton
 * « Jouer ».
 */
export function LaunchSheet({ gameId, net, open, onClose }: LaunchSheetProps) {
  const navigate = useNavigate();
  const settings = useSettings();
  const progress = useProgress();
  const { records } = progress;
  const info = gameInfo(gameId);
  // La ligne n'est pas un jeu du moteur de questions : pas de mode, un record par ligne.
  const config: GameConfig | undefined = isQuizGame(gameId) ? games[gameId] : undefined;
  const saved = settings.games[gameId].line;
  // « Ma ligne » : la dernière ligne jouée, si elle est dans le périmètre.
  const myLine = saved && net?.line(saved) ? saved : undefined;
  // Ligne touchée dans cette ouverture ; sinon « Ma ligne » (même si le réseau arrive après).
  const [picked, setPicked] = useState<string | undefined>(undefined);
  const line = picked && net?.line(picked) ? picked : myLine;
  if (!info) return null;

  const perLine = config ? config.perLine !== undefined : true;
  const recordKey = !config
    ? line && lineRecordKey(line)
    : config.perLine
      ? line && `${config.perLine.recordPrefix}:${line}`
      : gameId;
  const record = recordKey ? records[recordKey] : undefined;
  const canPlay = !perLine || line !== undefined;
  // Défi du jour : déjà joué aujourd'hui ? On revoit alors l'écran de fin.
  const doneToday = config?.daily ? dailyDone(progress, parisDay(new Date())) : undefined;

  // La ligne : « 21 / 38 en 06:12 », et sous chaque pastille « 21/38 ».
  const lineTotal = (id: string) => net?.line(id)?.stationIds.length ?? 0;
  const recordText = !record
    ? 'Pas encore de record.'
    : config
      ? `Record${NBSP}: ${gameScoreLabel(record.score, config)}`
      : `Record${NBSP}: ${lineScoreLabel(record.score, lineTotal(line ?? ''))}${record.timeMs === undefined ? '' : ` en ${clockLabel(record.timeMs)}`}`;
  const captions = config
    ? undefined
    : Object.fromEntries(
        (net?.lines ?? []).flatMap((l) => {
          const best = records[lineRecordKey(l.id)];
          return best ? [[l.id, `${best.score}/${l.stationIds.length}`]] : [];
        }),
      );

  const play = () => {
    if (perLine && line) setGameLine(gameId, line);
    void navigate(config ? `/jeu/${gameId}` : `/ligne/${line}`);
  };

  return (
    <Sheet open={open} onClose={onClose} title={info.name}>
      <p className="launch-sheet__text">{info.explanation}</p>
      {config?.daily ? (
        <p className="launch-sheet__record">
          {doneToday === undefined
            ? 'Pas encore joué aujourd’hui.'
            : `Fait aujourd’hui${NBSP}: ${scoreLabel(doneToday, config?.questionCount ?? 0)}. Nouveau défi demain.`}
        </p>
      ) : (
        (!perLine || line) && <p className="launch-sheet__record">{recordText}</p>
      )}
      {config && config.modes.length > 1 && (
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
      {perLine && net && (
        <LinePicker
          net={net}
          myLine={myLine}
          picked={line}
          onPick={setPicked}
          captions={captions}
        />
      )}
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
  /** La ligne : le record sous chaque pastille (« 21/38 »). */
  captions?: Record<string, string>;
}

/** Choix de la ligne : « Ma ligne » en premier, puis toutes les autres dans l'ordre du réseau. */
function LinePicker({ net, myLine, picked, onPick, captions }: LinePickerProps) {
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
          <PillGrid
            label="Ma ligne"
            lines={mine}
            states={states}
            onToggle={onPick}
            size={44}
            captions={captions}
          />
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
          captions={captions}
        />
      </div>
    </>
  );
}
