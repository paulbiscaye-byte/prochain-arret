import type { Line, Mode } from '../domain/network';
import { lineName } from './labels';
import { LinePill } from './LinePill';
import './PillGrid.css';

/**
 * États d'une pastille de la grille (docs/design.md, PillGrid). Avant validation : `idle` ou
 * `selected`. Après : `found` (trouvée), `missed` (oubliée), `wrong` (en trop), `off` (hors sujet).
 */
export type PillState = 'idle' | 'selected' | 'found' | 'missed' | 'wrong' | 'off';

const MARKS: Record<PillState, { sign: string; tone: string; spoken: string }> = {
  idle: { sign: '', tone: '', spoken: '' },
  selected: { sign: '✓', tone: 'sel', spoken: '' },
  found: { sign: '✓', tone: 'ok', spoken: 'trouvée' },
  missed: { sign: '!', tone: 'ko', spoken: 'oubliée' },
  wrong: { sign: '✕', tone: 'ko', spoken: 'en trop' },
  off: { sign: '', tone: '', spoken: '' },
};

interface PillGridProps {
  /** Nom du groupe pour les lecteurs d'écran : « Lignes à choisir ». */
  label: string;
  lines: Line[];
  /** État de chaque ligne ; une ligne absente est au repos. */
  states: Record<string, PillState>;
  onToggle?: (lineId: string) => void;
  /** Taille des pastilles, en pixels. */
  size?: number;
  /** Petit texte sous certaines pastilles : le record de La ligne (« 21/38 »). */
  captions?: Record<string, string>;
}

/** Titres des sections de la grille, quand elle mêle plusieurs modes (jeux.md, Grille de pastilles). */
const SECTION_TITLES: Record<Mode, string> = { metro: 'Métro', rer: 'RER', tram: 'Tram' };
const MODE_ORDER: Mode[] = ['metro', 'rer', 'tram'];

/**
 * Grille de 4 colonnes de pastilles à toucher (Q3, et Q2 en mode Saisie). En mode « + RER et
 * tram », une section par mode, sous un titre : Métro, puis RER, puis Tram.
 */
export function PillGrid(props: PillGridProps) {
  const { label, lines } = props;
  const modes = MODE_ORDER.filter((mode) => lines.some((line) => line.mode === mode));
  if (modes.length <= 1) return <Pills {...props} />;
  return (
    <div className="pill-grid__sections" role="group" aria-label={label}>
      {modes.map((mode) => (
        <section key={mode} className="pill-grid__section">
          <p className="pill-grid__title" aria-hidden="true">
            {SECTION_TITLES[mode]}
          </p>
          <Pills
            {...props}
            label={SECTION_TITLES[mode]}
            lines={lines.filter((line) => line.mode === mode)}
          />
        </section>
      ))}
    </div>
  );
}

function Pills({ label, lines, states, onToggle, size = 54, captions }: PillGridProps) {
  return (
    <ul className="pill-grid" aria-label={label}>
      {lines.map((line) => {
        const state = states[line.id] ?? 'idle';
        const touchable = state === 'idle' || state === 'selected';
        const { sign, tone, spoken } = MARKS[state];
        return (
          <li key={line.id} className={`pill-grid__cell pill-grid__cell--${state}`}>
            <button
              type="button"
              className="pill-grid__button"
              aria-label={spoken ? `${lineName(line.label, line.mode)}, ${spoken}` : undefined}
              aria-pressed={touchable ? state === 'selected' : undefined}
              aria-disabled={!touchable || undefined}
              onClick={touchable ? () => onToggle?.(line.id) : undefined}
            >
              <LinePill
                label={line.label}
                color={line.color}
                textColor={line.textColor}
                size={size}
                mode={line.mode}
              />
              {sign && (
                <span className={`pill-grid__badge pill-grid__badge--${tone}`} aria-hidden="true">
                  {sign}
                </span>
              )}
            </button>
            {captions?.[line.id] && (
              <span className="pill-grid__caption">
                <span className="visually-hidden">, record{'\u00a0'}: </span>
                {captions[line.id]}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
