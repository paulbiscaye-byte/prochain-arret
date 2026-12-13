import { useEffect } from 'react';
import { announce } from './announce';
import './AttemptNotice.css';

interface AttemptNoticeProps {
  /** Raison, en gras : « Pas un terminus : ». */
  reason: string;
  /** Suite de la phrase : « Porte de la Villette est bien sur la 7, mais pas au bout. » */
  detail: string;
  /** Erreurs déjà faites sur la question. */
  errors: number;
  /** Erreur qui arrête la question (la 2ᵉ). */
  maxErrors: number;
  onSkip: () => void;
  id?: string;
}

// En toutes lettres : un « e » en exposant ferait moins de 13 px (docs/design.md, Typographie).
const ORDINALS: Record<number, string> = { 2: 'deuxième', 3: 'troisième', 4: 'quatrième' };
const ordinal = (n: number) => ORDINALS[n] ?? `${n}ᵉ`;

/**
 * Bandeau d'erreur du mode Saisie : raison, nombre d'erreurs, lien « Passer ».
 * Donner `key={errors}` pour rejouer le tremblement à chaque erreur.
 */
export function AttemptNotice({
  reason,
  detail,
  errors,
  maxErrors,
  onSkip,
  id,
}: AttemptNoticeProps) {
  useEffect(() => announce(`${reason} ${detail}`), [reason, detail, errors]);
  return (
    <div className="attempt-notice" id={id}>
      <p className="attempt-notice__text">
        <b>{reason}</b> {detail}
      </p>
      <div className="attempt-notice__foot">
        <span>
          {errors} erreur{errors > 1 ? 's' : ''} · à la {ordinal(maxErrors)}, la question s’arrête
        </span>
        <button type="button" className="attempt-notice__skip" onClick={onSkip}>
          Passer
        </button>
      </div>
    </div>
  );
}
