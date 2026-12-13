import { useEffect } from 'react';
import type { Outcome } from '../domain/questions/types';
import { announce } from './announce';
import { PrimaryButton } from './PrimaryButton';
import './FeedbackPanel.css';

interface FeedbackPanelProps {
  outcome: Outcome;
  title: string;
  /** Phrase qui donne toute la réponse. */
  explanation: string;
  onNext: () => void;
  nextLabel?: string;
}

/** Panneau du bas après une réponse : titre, explication, « Question suivante ». */
export function FeedbackPanel({
  outcome,
  title,
  explanation,
  onNext,
  nextLabel = 'Question suivante',
}: FeedbackPanelProps) {
  useEffect(() => announce(`${title}. ${explanation}`), [title, explanation]);
  return (
    <section className={`feedback-panel feedback-panel--${outcome}`}>
      <strong className="feedback-panel__title">{title}</strong>
      <p className="feedback-panel__text">{explanation}</p>
      <PrimaryButton onClick={onNext}>{nextLabel}</PrimaryButton>
    </section>
  );
}
