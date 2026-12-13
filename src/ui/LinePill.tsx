import type { CSSProperties } from 'react';
import type { Mode } from '../domain/network';
import { lineName } from './labels';
import './LinePill.css';

interface LinePillProps {
  /** Numéro affiché : « 7 », « 3bis », « A », « T3a »… */
  label: string;
  /** Couleurs de la ligne : elles viennent des données, pas des jetons. */
  color: string;
  textColor: string;
  /** Hauteur en pixels, de 16 à 96. */
  size: number;
  /** Forme : disque (métro), carré arrondi (RER), pilule (tram). */
  mode?: Mode;
}

export function LinePill({ label, color, textColor, size, mode = 'metro' }: LinePillProps) {
  const isBis = label.endsWith('bis');
  const style = {
    '--pill-color': color,
    '--pill-text': textColor,
    '--pill-size': `${size}px`,
  } as CSSProperties;

  return (
    <span
      className={`line-pill line-pill--${mode}`}
      style={style}
      role="img"
      aria-label={lineName(label, mode)}
    >
      <span aria-hidden="true">
        {isBis ? label.slice(0, -3) : label}
        {isBis && <small>bis</small>}
      </span>
    </span>
  );
}
