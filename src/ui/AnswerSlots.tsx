import './AnswerSlots.css';

export interface Slot {
  /** Réponse trouvée, ou rien tant que la case est vide. */
  value?: string;
  /** Libellé gris de la case vide : « Terminus 2 ». */
  placeholder: string;
}

/** Mode Saisie : une case par réponse attendue, remplie dans l'ordre où on trouve. */
export function AnswerSlots({ slots }: { slots: Slot[] }) {
  return (
    <ol className="answer-slots" aria-label="Réponses trouvées">
      {slots.map((slot, i) =>
        slot.value ? (
          <li key={i} className="answer-slots__slot answer-slots__slot--found">
            {slot.value}
            <span className="answer-slots__sign" aria-hidden="true">
              ✓
            </span>
          </li>
        ) : (
          <li key={i} className="answer-slots__slot">
            {slot.placeholder}
            <span className="visually-hidden">, à trouver</span>
          </li>
        ),
      )}
    </ol>
  );
}
