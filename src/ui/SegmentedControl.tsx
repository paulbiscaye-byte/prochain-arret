import './SegmentedControl.css';

export interface Segment<T extends string> {
  value: T;
  label: string;
  /** Pas encore disponible : visible, mais on ne peut pas le choisir. */
  disabled?: boolean;
}

interface SegmentedControlProps<T extends string> {
  /** Nom du réglage pour les lecteurs d'écran : « Réseau », « Réponses », « Thème ». */
  label: string;
  options: Segment<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** Choix entre quelques valeurs : Réseau, Réponses, Thème. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <div
      className="segmented-control"
      role="group"
      aria-label={label}
      style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="segmented-control__segment"
          aria-pressed={option.value === value}
          aria-disabled={option.disabled || undefined}
          onClick={() => {
            if (!option.disabled) onChange(option.value);
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
