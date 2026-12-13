import { useEffect, useRef, useState } from 'react';
import { NBSP } from '../domain/questions/wording';
import { sessionScore, type Session } from '../domain/session';
import { shareText } from '../domain/share';
import type { ScopedNetwork } from '../domain/scope';
import { announce } from '../ui/announce';
import { countLabel, scoreLabel, streakLabel } from '../ui/labels';
import { LinePill } from '../ui/LinePill';
import { PrimaryButton } from '../ui/PrimaryButton';
import { StationPlate } from '../ui/StationPlate';
import './ResultsScreen.css';

interface ResultsScreenProps {
  gameName: string;
  session: Session;
  newRecord: boolean;
  /** Série de jours, partie comprise. */
  streak: number;
  net: ScopedNetwork;
  /** Phrase de plus sous la série : « Tu maîtrises 12 des 38 stations de la 7. » */
  note?: string;
  /** Quiz express : durée de la partie, en secondes, pour le texte partagé. */
  timeLimit?: number;
  /** Absent pour le défi du jour : une seule partie par jour. */
  onReplay?: () => void;
  onHome: () => void;
}

/** Partage : menu du téléphone s'il existe, sinon presse-papiers. */
async function shareResult(text: string): Promise<'partage' | 'copie' | 'annule' | 'echec'> {
  if (typeof navigator.share === 'function' && (navigator.canShare?.({ text }) ?? true)) {
    try {
      await navigator.share({ text });
      return 'partage';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'annule';
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copie';
  } catch {
    return copyWithSelection(text) ? 'copie' : 'echec';
  }
}

/** Copie de secours, quand le presse-papiers moderne est refusé (page non sécurisée, vieux navigateur). */
function copyWithSelection(text: string): boolean {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    area.remove();
  }
}

const VERDICT_LABELS = { juste: 'Juste', presque: 'Presque', faux: 'Raté' } as const;

const SHARE_MESSAGES = {
  copie: 'Résultat copié. Colle-le dans un message.',
  echec: 'Impossible de partager ou de copier le résultat.',
} as const;

/** Fin de partie (docs/jeux.md, Fin de partie ; docs/design.md, Écrans). */
export function ResultsScreen({
  gameName,
  session,
  newRecord,
  streak,
  net,
  note,
  timeLimit,
  onReplay,
  onHome,
}: ResultsScreenProps) {
  const [shareNote, setShareNote] = useState<string | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const score = sessionScore(session);
  const total = session.questions.length;
  // Quiz express : on compte les bonnes réponses et on revoit toutes les questions.
  const counted = session.scoring === 'count';
  const scoreText = counted ? countLabel(score) : scoreLabel(score, total);
  const missed = session.questions
    .map((question, i) => ({ question, result: session.results[i] }))
    .filter(({ result }) => result && (counted || result.verdict.outcome !== 'juste'));

  // Arrivée sur l'écran : le focus va au score, qui est lu, avec le record s'il y en a un.
  useEffect(() => {
    title.current?.focus();
    announce(
      `Partie terminée. Ton score${NBSP}: ${scoreText}.${newRecord ? ' Nouveau record.' : ''}`,
    );
  }, [scoreText, newRecord]);

  const onShare = async () => {
    setShareNote(null);
    const text = shareText({
      gameName,
      score,
      total,
      streak,
      outcomes: session.results.map((r) => r.verdict.outcome),
      url: window.location.origin,
      scoreText: counted
        ? `${countLabel(score)}${timeLimit ? ` en ${timeLimit}${NBSP}s` : ''}`
        : undefined,
    });
    const outcome = await shareResult(text);
    if (outcome === 'copie' || outcome === 'echec') {
      setShareNote(SHARE_MESSAGES[outcome]);
      announce(SHARE_MESSAGES[outcome]);
    }
  };

  return (
    <main className="results">
      <header className="results__head">
        <p className="results__game">{gameName}</p>
        <h1 className="results__score" ref={title} tabIndex={-1}>
          <span className="visually-hidden">{`Ton score${NBSP}: `}</span>
          {counted ? (
            <>
              {score}
              <span className="results__score-unit">
                {score >= 2 ? 'bonnes réponses' : 'bonne réponse'}
              </span>
            </>
          ) : (
            scoreText
          )}
        </h1>
        {newRecord && <p className="results__record">Nouveau record</p>}
        <p className="results__streak">{streakLabel(streak)}</p>
        {note && <p className="results__note-line">{note}</p>}
      </header>

      <section className="results__review" aria-labelledby="results-review">
        <h2 className="results__heading" id="results-review">
          {counted
            ? total === 0
              ? 'Aucune réponse'
              : 'Tes réponses'
            : missed.length === 0
              ? 'Aucune erreur'
              : 'À revoir'}
        </h2>
        {missed.length > 0 && (
          <ol className="results__list">
            {missed.map(({ question, result }) => {
              const line = question.prompt.pill ? net.line(question.prompt.pill) : undefined;
              return (
                <li key={question.key} className="results__item">
                  {question.prompt.plate ? <StationPlate name={question.prompt.plate} /> : null}
                  <p className="results__question">
                    {line && (
                      <LinePill
                        label={line.label}
                        color={line.color}
                        textColor={line.textColor}
                        size={28}
                        mode={line.mode}
                      />
                    )}
                    <span>{question.prompt.text}</span>
                  </p>
                  {counted && (
                    <p className={`results__verdict results__verdict--${result.verdict.outcome}`}>
                      {VERDICT_LABELS[result.verdict.outcome]}
                    </p>
                  )}
                  <p className="results__answer">{question.explain(result.verdict)}</p>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <div className="results__buttons">
        {onReplay ? (
          <>
            <PrimaryButton onClick={onReplay}>Rejouer</PrimaryButton>
            {/* Une partie sans aucune réponse (Quiz express) n'a rien à partager. */}
            {total > 0 && (
              <button type="button" className="results__button" onClick={() => void onShare()}>
                Partager
              </button>
            )}
          </>
        ) : (
          // Sans « Rejouer », partager devient le bouton principal.
          <PrimaryButton onClick={() => void onShare()}>Partager</PrimaryButton>
        )}
        <button type="button" className="results__button" onClick={onHome}>
          Accueil
        </button>
        {shareNote && <p className="results__note">{shareNote}</p>}
      </div>
    </main>
  );
}
