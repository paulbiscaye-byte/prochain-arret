import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { countdownLabel, dayLabel, msUntilParisMidnight } from '../domain/daily';
import { NBSP } from '../domain/questions/wording';
import type { ScopedNetwork } from '../domain/scope';
import { replayAnswers, sessionScore, type Progress } from '../domain/session';
import { shareText } from '../domain/share';
import { displayedStreak, parisDay } from '../domain/streak';
import { defiDuJour, dailySession } from '../games/defiDuJour';
import { announce } from '../ui/announce';
import { scoreLabel } from '../ui/labels';
import { SHARE_MESSAGES, shareResult } from '../ui/shareResult';
import './DailyPlate.css';

interface DailyPlateProps {
  /** Le réseau Métro : le défi est le même pour tous, quel que soit le réglage. */
  net: ScopedNetwork;
  progress: Progress;
  /** Heure de départ de l'horloge (les tests la fixent). */
  initialNow?: Date;
}

const SIGNS = { juste: '✓', presque: '½', faux: '✕' } as const;

/**
 * Plaque du Défi du jour, en tête de l'accueil (docs/jeux.md, 6. Défi du jour ; docs/design.md,
 * Plaque du Défi du jour) : à jouer, en cours, ou fait (score, carrés, Partager, Revoir).
 */
export function DailyPlate({ net, progress, initialNow }: DailyPlateProps) {
  const navigate = useNavigate();
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [now, setNow] = useState(() => initialNow ?? new Date());
  // La plaque a sa propre horloge : restée ouverte après minuit, elle passe au nouveau défi.
  const today = parisDay(now);
  const saved = progress.daily?.day === today ? progress.daily : undefined;
  const done = saved?.done === true;

  // Un tic au début de chaque minute (compte à rebours, passage de minuit), et au retour
  // au premier plan.
  useEffect(() => {
    if (initialNow) return;
    let timer = 0;
    const tick = () => {
      const t = new Date();
      setNow(t);
      timer = window.setTimeout(tick, 60_000 - (t.getTime() % 60_000) + 50);
    };
    timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    const onVisible = () => setNow(new Date());
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [initialNow]);

  // Les réponses rejouées sur le même défi (carrés, score). Refait seulement si le jour ou
  // les réponses changent.
  const session = useMemo(
    () => (saved?.done ? replayAnswers(dailySession(net, today), saved) : null),
    [net, today, saved],
  );

  const play = () => void navigate(`/jeu/${defiDuJour.id}`);
  const title = `Défi du ${dayLabel(today)}`;
  const total = defiDuJour.questionCount;

  if (!saved) {
    return (
      <section className="daily-plate" aria-labelledby="daily-plate-title">
        <h2 className="daily-plate__kicker" id="daily-plate-title">
          {title}
        </h2>
        <p className="daily-plate__lead">5{NBSP}questions, les mêmes pour tout le monde</p>
        <button type="button" className="daily-plate__main" onClick={play}>
          Jouer le défi
        </button>
      </section>
    );
  }

  if (!done) {
    const given = saved.answers.length;
    return (
      <section className="daily-plate" aria-labelledby="daily-plate-title">
        <h2 className="daily-plate__kicker" id="daily-plate-title">
          {title} · en cours
        </h2>
        <p className="daily-plate__lead">
          {given} {given >= 2 ? 'réponses' : 'réponse'} sur {total}
        </p>
        <button type="button" className="daily-plate__main" onClick={play}>
          Reprendre le défi
        </button>
      </section>
    );
  }

  // Si les données ont changé depuis, on montre seulement le score enregistré, sans carrés.
  const outcomes = session?.results.map((r) => r.verdict.outcome) ?? [];
  const score = session ? sessionScore(session) : saved.score;

  const onShare = async () => {
    setShareNote(null);
    const text = shareText({
      gameName: title,
      score,
      total,
      streak: displayedStreak(progress.streak, today),
      outcomes,
      url: window.location.origin,
    });
    const outcome = await shareResult(text);
    if (outcome === 'copie' || outcome === 'echec') {
      setShareNote(SHARE_MESSAGES[outcome]);
      announce(SHARE_MESSAGES[outcome]);
    }
  };

  return (
    <section className="daily-plate" aria-labelledby="daily-plate-title">
      <h2 className="daily-plate__kicker" id="daily-plate-title">
        {title} · fait
      </h2>
      <div className="daily-plate__result">
        <p className="daily-plate__score">
          <span className="visually-hidden">{`Ton score${NBSP}: `}</span>
          {scoreLabel(score, total)}
        </p>
        {outcomes.length > 0 && (
          <>
            {/* Un signe dans chaque carré : la couleur seule ne suffit pas. */}
            <ol className="daily-plate__squares" aria-hidden="true">
              {outcomes.map((o, i) => (
                <li key={i} className={`daily-plate__square daily-plate__square--${o}`}>
                  {SIGNS[o]}
                </li>
              ))}
            </ol>
            <p className="visually-hidden">{outcomesSummary(outcomes)}</p>
          </>
        )}
      </div>
      <div className="daily-plate__buttons">
        <button type="button" className="daily-plate__main" onClick={() => void onShare()}>
          Partager
        </button>
        <button type="button" className="daily-plate__second" onClick={play}>
          Revoir
        </button>
      </div>
      {shareNote && <p className="daily-plate__note">{shareNote}</p>}
      <p className="daily-plate__note">
        Nouveau défi dans {countdownLabel(msUntilParisMidnight(now))}
      </p>
    </section>
  );
}

/** « 3 justes, 1 presque, 1 ratée. » pour les lecteurs d'écran. */
function outcomesSummary(outcomes: readonly ('juste' | 'presque' | 'faux')[]): string {
  const count = (o: string) => outcomes.filter((x) => x === o).length;
  const parts = [
    [count('juste'), 'juste', 'justes'],
    [count('presque'), 'presque', 'presque'],
    [count('faux'), 'ratée', 'ratées'],
  ]
    .filter(([n]) => (n as number) > 0)
    .map(([n, one, many]) => `${n} ${(n as number) >= 2 ? many : one}`);
  return `${parts.join(', ')}.`;
}
