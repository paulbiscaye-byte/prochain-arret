import { useNavigate } from 'react-router';
import { NBSP } from '../domain/questions/wording';
import type { AnswerMode } from '../domain/questions/types';
import { games, type GameId } from '../games';
import { useProgress } from '../state/progress';
import { setGameMode, useSettings } from '../state/settings';
import { scoreLabel } from '../ui/labels';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Sheet } from '../ui/Sheet';
import { gameInfo } from './gameInfo';
import './LaunchSheet.css';

const MODE_LABELS: Record<AnswerMode, string> = { choix: 'Choix', saisie: 'Saisie' };

interface LaunchSheetProps {
  /** Le jeu montré, gardé pendant la fermeture. */
  gameId: GameId;
  open: boolean;
  onClose: () => void;
}

/**
 * Feuille de lancement (docs/jeux.md, Lancement d'un jeu) : nom, explication, record,
 * réglages du jeu mémorisés par jeu, bouton « Jouer ».
 */
export function LaunchSheet({ gameId, open, onClose }: LaunchSheetProps) {
  const navigate = useNavigate();
  const settings = useSettings();
  const { records } = useProgress();
  const info = gameInfo(gameId);
  const config = games[gameId];
  const record = records[gameId];
  if (!info) return null;

  return (
    <Sheet open={open} onClose={onClose} title={info.name}>
      <p className="launch-sheet__text">{info.explanation}</p>
      <p className="launch-sheet__record">
        {record
          ? `Record${NBSP}: ${scoreLabel(record.score, config.questionCount)}`
          : 'Pas encore de record.'}
      </p>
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
      <PrimaryButton onClick={() => navigate(`/jeu/${gameId}`)}>Jouer</PrimaryButton>
    </Sheet>
  );
}
