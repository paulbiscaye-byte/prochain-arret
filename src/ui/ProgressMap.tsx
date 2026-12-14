import type { CSSProperties } from 'react';
import { NBSP } from '../domain/questions/wording';
import './ProgressMap.css';

export interface ProgressMapRow {
  lineId: string;
  /** Couleur de la ligne : elle vient des données. */
  color: string;
  /** Un point par station, dans l'ordre de la ligne ; vrai si la station est maîtrisée. */
  dots: boolean[];
}

interface ProgressMapProps {
  rows: ProgressMapRow[];
  mastered: number;
  total: number;
  /** Colonnes au plus : au-delà, une ligne passe sur plusieurs rangées. */
  maxColumns?: number;
}

/**
 * Carte de progression (docs/design.md, ProgressMap) : une rangée par ligne, un point par
 * station, coloré si la station est maîtrisée. Autant de colonnes que la plus longue ligne,
 * `maxColumns` au plus (la plus longue ligne du métro) : une ligne plus longue (RER C, D) passe
 * sur plusieurs rangées.
 */
export function ProgressMap({ rows, mastered, total, maxColumns = Infinity }: ProgressMapProps) {
  const columns = Math.min(maxColumns, Math.max(1, ...rows.map((r) => r.dots.length)));
  return (
    <div
      className="progress-map"
      role="img"
      aria-label={`Carte de progression${NBSP}: ${mastered} ${
        mastered >= 2 ? 'stations maîtrisées' : 'station maîtrisée'
      } sur ${total}`}
      style={{ '--columns': columns } as CSSProperties}
    >
      {rows.map((row) => (
        <div
          key={row.lineId}
          className="progress-map__row"
          style={{ '--line-color': row.color } as CSSProperties}
        >
          {row.dots.map((on, i) => (
            <i key={i} className={on ? 'progress-map__dot is-on' : 'progress-map__dot'} />
          ))}
        </div>
      ))}
    </div>
  );
}
