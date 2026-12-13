import { useId, type Ref } from 'react';
import './TextAnswerField.css';

interface TextAnswerFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Touche « OK » du clavier. Le champ garde le focus : le clavier ne se ferme pas. */
  onSubmit: (value: string) => void;
  /** « OK » sur un champ vide (par exemple pour passer à la question suivante). */
  onEmptySubmit?: () => void;
  /** Lu par les lecteurs d'écran : « Ta réponse ». */
  label: string;
  placeholder?: string;
  disabled?: boolean;
  /** Pour donner le focus au champ depuis l'écran. */
  ref?: Ref<HTMLInputElement>;
  /** Id du message de retour (AttemptNotice), lu après la saisie. */
  describedBy?: string;
}

/** Champ de réponse du mode Saisie (docs/design.md, TextAnswerField). */
export function TextAnswerField({
  value,
  onChange,
  onSubmit,
  onEmptySubmit,
  label,
  placeholder,
  disabled = false,
  ref,
  describedBy,
}: TextAnswerFieldProps) {
  const id = useId();
  return (
    <form
      className="text-answer-field"
      onSubmit={(event) => {
        event.preventDefault();
        if (value.trim()) onSubmit(value);
        else onEmptySubmit?.();
      }}
    >
      <label className="visually-hidden" htmlFor={id}>
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        className="text-answer-field__input"
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        aria-describedby={describedBy}
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="go"
      />
    </form>
  );
}
