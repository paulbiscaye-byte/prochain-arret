import type { ReactNode } from 'react';
import './OptionButton.css';

/**
 * États d'une proposition (docs/design.md, Composants ; docs/jeux.md, Après chaque réponse).
 * Avant validation : `idle` ou `selected`. Après : `found` (juste), `wrong` (en trop),
 * `missed` (oubliée) ou `off` (hors sujet). `disabled` : pas encore touchable.
 */
export type OptionState = 'idle' | 'selected' | 'found' | 'wrong' | 'missed' | 'off' | 'disabled';

/** Ce que lit un lecteur d'écran, et le signe affiché : l'état ne repose jamais sur la couleur. */
const MARKS: Record<OptionState, { sign: string; spoken: string }> = {
  idle: { sign: '', spoken: '' },
  selected: { sign: '✓', spoken: '' },
  found: { sign: '✓', spoken: 'juste' },
  wrong: { sign: '✕', spoken: 'en trop' },
  missed: { sign: '!', spoken: 'oubliée' },
  off: { sign: '', spoken: '' },
  disabled: { sign: '', spoken: '' },
};

interface OptionButtonProps {
  state: OptionState;
  children: ReactNode;
  onClick?: () => void;
}

export function OptionButton({ state, children, onClick }: OptionButtonProps) {
  const touchable = state === 'idle' || state === 'selected';
  const { sign, spoken } = MARKS[state];
  return (
    <button
      type="button"
      className={`option-button option-button--${state}`}
      aria-pressed={touchable ? state === 'selected' : undefined}
      aria-disabled={!touchable || undefined}
      onClick={touchable ? onClick : undefined}
    >
      <span className="option-button__label">{children}</span>
      {sign && (
        <span className="option-button__sign" aria-hidden="true">
          {sign}
        </span>
      )}
      {spoken && <span className="visually-hidden">, {spoken}</span>}
    </button>
  );
}
