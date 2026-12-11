import type { CSSProperties } from 'react';
import './LinePill.css';

interface LinePillProps {
  /** Numéro affiché : « 7 », « 3bis »… */
  label: string;
  /** Couleurs de la ligne : elles viennent des données, pas des jetons. */
  color: string;
  textColor: string;
  /** Diamètre en pixels, de 16 à 96. */
  size: number;
}

export function LinePill({ label, color, textColor, size }: LinePillProps) {
  const isBis = label.endsWith('bis');
  const style = {
    '--pill-color': color,
    '--pill-text': textColor,
    '--pill-size': `${size}px`,
  } as CSSProperties;

  return (
    <span className="line-pill" style={style} role="img" aria-label={`Ligne ${label}`}>
      <span aria-hidden="true">
        {isBis ? label.slice(0, -3) : label}
        {isBis && <small>bis</small>}
      </span>
    </span>
  );
}
