import type { CSSProperties } from 'react';
import type { Outcome } from '../domain/questions/types';
import { NBSP } from '../domain/questions/wording';
import { pointsLabel } from './labels';
import './QuizBar.css';

interface QuizBarProps {
  /** Résultat de chaque question déjà répondue, dans l'ordre. */
  results: Outcome[];
  /** Nombre de questions de la partie. */
  total: number;
  points: number;
  onQuit: () => void;
  /** Quiz express : part du temps qui reste, de 1 à 0. */
  timeLeft?: number;
}

/** « Question 4 sur 10 : 2 justes, 1 presque, 1 raté. » */
function summary(current: number, total: number, results: Outcome[]): string {
  const count = (o: Outcome) => results.filter((r) => r === o).length;
  const parts = [
    [count('juste'), 'juste', 'justes'],
    [count('presque'), 'presque', 'presque'],
    [count('faux'), 'raté', 'ratés'],
  ]
    .filter(([n]) => (n as number) > 0)
    .map(([n, one, many]) => `${n} ${(n as number) > 1 ? many : one}`);
  const head = `Question ${current} sur ${total}`;
  return parts.length ? `${head}${NBSP}: ${parts.join(', ')}.` : `${head}.`;
}

/** Barre du haut d'une partie : quitter, avancement, points. */
export function QuizBar({ results, total, points, onQuit, timeLeft }: QuizBarProps) {
  const current = Math.min(results.length + 1, total);
  return (
    <div className="quiz-bar">
      <button
        type="button"
        className="quiz-bar__quit"
        onClick={onQuit}
        aria-label="Quitter la partie"
      >
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
          <path d="M3 3l12 12M15 3L3 15" />
        </svg>
      </button>
      <div className="quiz-bar__middle">
        <p className="visually-hidden">{summary(current, total, results)}</p>
        <ol className="quiz-bar__steps" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => {
            const state =
              i < results.length ? results[i] : i === results.length ? 'current' : 'todo';
            return <li key={i} className={`quiz-bar__step quiz-bar__step--${state}`} />;
          })}
        </ol>
        {timeLeft !== undefined && (
          <div
            className="quiz-bar__time"
            style={{ '--time-left': Math.max(0, Math.min(1, timeLeft)) } as CSSProperties}
            aria-hidden="true"
          />
        )}
      </div>
      <span className="quiz-bar__points">{pointsLabel(points)}</span>
    </div>
  );
}
