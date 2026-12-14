import { useEffect, useRef, useState } from 'react';
import { Navigate, useBlocker, useNavigate, useParams } from 'react-router';
import {
  addFound,
  autoMatch,
  clockLabel,
  createLineGame,
  elapsedMs,
  giveUp,
  isLineGameOver,
  lineScoreLabel,
  lineShareText,
  submitLineEntry,
  type LineGame,
  type LineNotice,
} from '../domain/lineGame';
import { isMastered } from '../domain/mastery';
import { LINE_GAME_ID } from '../games';
import type { Line } from '../domain/network';
import { NBSP, ofLine } from '../domain/questions/wording';
import { scopeNetwork, type ScopedNetwork } from '../domain/scope';
import { displayedStreak, parisDay } from '../domain/streak';
import { useNetwork } from '../state/network';
import { queueFinishedGame } from '../state/league';
import { saveLineGame } from '../state/progress';
import { useSettings } from '../state/settings';
import { appStore } from '../state/store';
import { announce } from '../ui/announce';
import { lineName, lineTag, streakLabel } from '../ui/labels';
import { LineDiagram, type StopState } from '../ui/LineDiagram';
import { LinePill } from '../ui/LinePill';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SHARE_MESSAGES, shareResult } from '../ui/shareResult';
import { Sheet } from '../ui/Sheet';
import { TextAnswerField } from '../ui/TextAnswerField';
import { useKeyboardViewport } from '../ui/useKeyboardViewport';
import { vibrateFor } from '../ui/vibrate';
import './LineGameScreen.css';
import './QuizScreen.css';
import './ResultsScreen.css';

type Phase =
  | { kind: 'playing'; round: number }
  | { kind: 'results'; round: number; game: LineGame; newRecord: boolean };

/** Revient en arrière si l'on vient de l'appli, sinon va à l'accueil. */
function useGoHome(): () => void {
  const navigate = useNavigate();
  return () => {
    if ((window.history.state as { idx?: number } | null)?.idx) void navigate(-1);
    else void navigate('/', { replace: true });
  };
}

/** État d'une station sur le plan. */
function stopState(game: LineGame, id: string): StopState {
  if (game.found.includes(id)) return 'found';
  if (game.missed.includes(id)) return 'missed';
  return 'hidden';
}

/** La ligne : /ligne/:lineId (docs/jeux.md, 5. La ligne ; maquette 4). */
export function LineGameScreen() {
  const { lineId = '' } = useParams();
  const state = useNetwork();
  const settings = useSettings();
  const goHome = useGoHome();
  const [phase, setPhase] = useState<Phase>({ kind: 'playing', round: 0 });

  if (state.status !== 'ready') {
    return (
      <main className="quiz quiz--message">
        <p className="quiz__message" role={state.status === 'error' ? 'alert' : undefined}>
          {state.status === 'error'
            ? 'Impossible de charger le réseau. Vérifie ta connexion, puis recharge la page.'
            : 'Chargement…'}
        </p>
      </main>
    );
  }
  const net = scopeNetwork(state.network.network, settings.scope);
  const line = net.line(lineId);
  if (!line) return <Navigate to="/" replace />;

  if (phase.kind === 'results') {
    return (
      <LineResults
        net={net}
        line={line}
        game={phase.game}
        newRecord={phase.newRecord}
        onReplay={() => setPhase({ kind: 'playing', round: phase.round + 1 })}
        onHome={goHome}
      />
    );
  }
  return (
    <LinePlay
      key={phase.round}
      // Le périmètre est lu au début de la partie, puis ne bouge plus.
      net={net}
      line={line}
      onFinish={(game) => {
        const newRecord = saveLineGame(game);
        queueFinishedGame({
          game: { game: LINE_GAME_ID, line: line.id },
          score: game.found.length,
          durationMs: elapsedMs(game, game.endedAt ?? game.startedAt),
        });
        setPhase({ kind: 'results', round: phase.round, game, newRecord });
      }}
      onQuit={goHome}
    />
  );
}

interface LinePlayProps {
  net: ScopedNetwork;
  line: Line;
  onFinish: (game: LineGame) => void;
  onQuit: () => void;
}

function LinePlay(props: LinePlayProps) {
  const { line, onFinish, onQuit } = props;
  useKeyboardViewport();
  const settings = useSettings();
  const [net] = useState(props.net);
  const [game, setGame] = useState(() => createLineGame(net, line.id, Date.now()));
  const [text, setText] = useState('');
  const [notice, setNotice] = useState<{ notice: LineNotice; count: number } | null>(null);
  const [highlight, setHighlight] = useState<{ id: string; typed?: string; key: number }>();
  const [scrollTo, setScrollTo] = useState<{ id: string; key: number }>();
  const [shake, setShake] = useState(0);
  const [askGiveUp, setAskGiveUp] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const finishing = useRef(false);
  const total = game.stationIds.length;

  // Quitter en cours de partie (✕ ou bouton retour du téléphone) demande confirmation.
  const blocker = useBlocker(() => !finishing.current);

  useEffect(() => {
    field.current?.focus();
  }, []);

  const finish = (done: LineGame) => {
    if (finishing.current) return;
    finishing.current = true;
    // « Retour » pendant la feuille « Je sèche ? » : la navigation bloquée est oubliée.
    if (blocker.state === 'blocked') blocker.reset?.();
    onFinish(done);
  };

  const found = (stationId: string, typed?: string) => {
    const next = addFound(game, stationId, Date.now());
    setGame(next);
    setText('');
    setNotice(null);
    setHighlight({ id: stationId, typed, key: (highlight?.key ?? 0) + 1 });
    announce(`Trouvée${NBSP}: ${net.station(stationId)?.name ?? ''}.`);
    if (isLineGameOver(next)) {
      vibrateFor('juste', settings.vibrations);
      finish(next);
    }
  };

  const onChange = (value: string) => {
    setText(value);
    const id = autoMatch(game, net, value);
    if (id) found(id);
  };

  const onSubmit = (value: string) => {
    const outcome = submitLineEntry(game, net, value);
    if (outcome.kind === 'trouvee') {
      found(outcome.stationId, outcome.typed);
      return;
    }
    if (outcome.kind === 'deja') {
      setText('');
      setShake((n) => n + 1);
      setScrollTo({ id: outcome.stationId, key: (scrollTo?.key ?? 0) + 1 });
    }
    if (outcome.kind === 'ailleurs') setText('');
    setNotice({ notice: outcome.notice, count: (notice?.count ?? 0) + 1 });
    announce(`${outcome.notice.reason} ${outcome.notice.detail}`);
  };

  const resume = () => {
    setAskGiveUp(false);
    blocker.reset?.();
    field.current?.focus();
  };

  return (
    <main className="quiz">
      <div className="quiz__inner line-game">
        <header className="line-game__head">
          <button
            type="button"
            className="line-game__quit"
            onClick={onQuit}
            aria-label="Quitter la partie"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M3 3l12 12M15 3L3 15" />
            </svg>
          </button>
          <LinePill
            label={line.label}
            color={line.color}
            textColor={line.textColor}
            size={34}
            mode={line.mode}
          />
          <h1 className="line-game__title">{lineName(line.label, line.mode)}</h1>
          <div className="line-game__count">
            <p className="line-game__found">
              <span className="visually-hidden">{`Stations trouvées${NBSP}: `}</span>
              {lineScoreLabel(game.found.length, total)}
            </p>
            <p className="line-game__clock">
              <span className="visually-hidden">{`Temps${NBSP}: `}</span>
              <LineClock game={game} />
              <span aria-hidden="true"> · </span>
              <button
                type="button"
                className="line-game__giveup"
                onClick={() => setAskGiveUp(true)}
              >
                Je sèche
              </button>
            </p>
          </div>
        </header>

        <div className="line-game__plan">
          <LineDiagram
            line={line}
            stationName={(id) => net.station(id)?.name ?? id}
            stateOf={(id) => stopState(game, id)}
            highlight={highlight}
            scrollTo={scrollTo}
          />
        </div>

        <div className="quiz__foot">
          {notice && (
            <p key={notice.count} className="line-game__notice" id="line-notice">
              <b>{notice.notice.reason}</b> {notice.notice.detail}
            </p>
          )}
          {/* Le champ n'est jamais recréé (il garderait sinon mal le focus, et le clavier se
              fermerait) : deux classes alternées relancent le tremblement. */}
          <div
            className={shake > 0 ? `line-game__field is-shaking-${shake % 2}` : 'line-game__field'}
          >
            <TextAnswerField
              ref={field}
              value={text}
              onChange={onChange}
              onSubmit={onSubmit}
              label="Une station de la ligne"
              placeholder="Tape une station"
              describedBy={notice ? 'line-notice' : undefined}
            />
          </div>
        </div>
      </div>

      <Sheet open={askGiveUp} onClose={resume} title={`Je sèche${NBSP}?`}>
        <p className="quiz__quit-text">
          Les stations manquantes seront révélées, et la partie sera finie.
        </p>
        <div className="quiz__quit-buttons">
          <PrimaryButton onClick={resume}>Continuer à chercher</PrimaryButton>
          <button
            type="button"
            className="quiz__secondary"
            onClick={() => {
              setAskGiveUp(false);
              finish(giveUp(game, Date.now()));
            }}
          >
            Révéler les stations
          </button>
        </div>
      </Sheet>

      <Sheet open={blocker.state === 'blocked'} onClose={resume} title={`Quitter${NBSP}?`}>
        <p className="quiz__quit-text">Cette partie ne sera pas comptée.</p>
        <div className="quiz__quit-buttons">
          <PrimaryButton onClick={resume}>Continuer la partie</PrimaryButton>
          <button type="button" className="quiz__secondary" onClick={() => blocker.proceed?.()}>
            Quitter
          </button>
        </div>
      </Sheet>
    </main>
  );
}

/**
 * Chrono de la partie, calculé sur l'heure réelle : il continue en arrière-plan. À part, pour
 * que seul lui se redessine à chaque seconde, pas le plan.
 */
function LineClock({ game }: { game: LineGame }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow((n) => Math.max(n, Date.now()));
    const timer = window.setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return <span>{clockLabel(elapsedMs(game, Math.max(now, game.startedAt)))}</span>;
}

interface LineResultsProps {
  net: ScopedNetwork;
  line: Line;
  game: LineGame;
  newRecord: boolean;
  onReplay: () => void;
  onHome: () => void;
}

/** Fin de La ligne : score, temps, record, série, puis le plan avec les stations révélées. */
function LineResults({ net, line, game, newRecord, onReplay, onHome }: LineResultsProps) {
  const [shareNote, setShareNote] = useState<string | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const { progress } = appStore.getState();
  const streak = displayedStreak(progress.streak, parisDay(new Date()));
  const total = game.stationIds.length;
  const timeMs = elapsedMs(game, game.endedAt ?? game.startedAt);
  const scoreText = lineScoreLabel(game.found.length, total);
  const mastered = game.stationIds.filter((id) => isMastered(progress.mastery, id)).length;

  useEffect(() => {
    title.current?.focus();
    announce(
      `Partie terminée. Ton score${NBSP}: ${scoreText}.${newRecord ? ' Nouveau record.' : ''}`,
    );
  }, [scoreText, newRecord]);

  const onShare = async () => {
    setShareNote(null);
    const outcome = await shareResult(
      lineShareText({
        lineLabel: lineTag(line.label, line.mode),
        found: game.found.length,
        total,
        timeMs,
        streak,
        url: window.location.origin,
      }),
    );
    if (outcome === 'copie' || outcome === 'echec') {
      setShareNote(SHARE_MESSAGES[outcome]);
      announce(SHARE_MESSAGES[outcome]);
    }
  };

  return (
    <main className="results">
      <header className="results__head">
        <p className="results__game">La ligne {lineTag(line.label, line.mode)}</p>
        <h1 className="results__score" ref={title} tabIndex={-1}>
          <span className="visually-hidden">{`Ton score${NBSP}: `}</span>
          {scoreText}
          <span className="results__score-unit">en {clockLabel(timeMs)}</span>
        </h1>
        {newRecord && <p className="results__record">Nouveau record</p>}
        <p className="results__streak">{streakLabel(streak)}</p>
        <p className="results__note-line">
          Tu maîtrises {mastered} des {total}
          {NBSP}stations {ofLine(line)}.
        </p>
      </header>

      <section className="results__review" aria-labelledby="results-review">
        <h2 className="results__heading" id="results-review">
          {game.missed.length === 0
            ? 'Aucun oubli'
            : `À revoir${NBSP}: ${game.missed.length}${NBSP}${game.missed.length >= 2 ? 'stations' : 'station'}`}
        </h2>
        <div className="line-game__results-plan">
          <LineDiagram
            line={line}
            stationName={(id) => net.station(id)?.name ?? id}
            stateOf={(id) => stopState(game, id)}
          />
        </div>
      </section>

      <div className="results__buttons">
        <PrimaryButton onClick={onReplay}>Rejouer</PrimaryButton>
        <button type="button" className="results__button" onClick={() => void onShare()}>
          Partager
        </button>
        <button type="button" className="results__button" onClick={onHome}>
          Accueil
        </button>
        {shareNote && <p className="results__note">{shareNote}</p>}
      </div>
    </main>
  );
}
