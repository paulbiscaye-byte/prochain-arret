import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Navigate, useBlocker, useNavigate, useParams } from 'react-router';
import type { AnswerMode, Question, Verdict } from '../domain/questions/types';
import { createRng } from '../domain/rng';
import { dayLabel } from '../domain/daily';
import { submitTyped, type SaisieNotice } from '../domain/saisie';
import { MAX_SAISIE_ERRORS, saisieProgress } from '../domain/scoring';
import { scopeNetwork, type ScopedNetwork } from '../domain/scope';
import {
  answerCurrent,
  createSession,
  isFinished,
  replayAnswers,
  sessionScore,
  stopSession,
  timeLeftMs,
  type GameConfig,
  type Session,
} from '../domain/session';
import { NBSP, ofLine } from '../domain/questions/wording';
import { isMastered } from '../domain/mastery';
import { displayedStreak, parisDay } from '../domain/streak';
import { games, isQuizGame, LINE_GAME_ID } from '../games';
import { dailySession } from '../games/defiDuJour';
import { useNetwork } from '../state/network';
import { queueFinishedGame } from '../state/league';
import { saveDailyAnswers, saveFinishedGame } from '../state/progress';
import { appStore } from '../state/store';
import { setGameLine, useSettings } from '../state/settings';
import { AnswerSlots } from '../ui/AnswerSlots';
import { announce } from '../ui/announce';
import { AttemptNotice } from '../ui/AttemptNotice';
import { FeedbackPanel } from '../ui/FeedbackPanel';
import { feedbackTitle, lineTag } from '../ui/labels';
import { LinePill } from '../ui/LinePill';
import { OptionButton } from '../ui/OptionButton';
import { PillGrid } from '../ui/PillGrid';
import { PrimaryButton } from '../ui/PrimaryButton';
import { QuizBar } from '../ui/QuizBar';
import { Sheet } from '../ui/Sheet';
import { StationPlate } from '../ui/StationPlate';
import { TextAnswerField } from '../ui/TextAnswerField';
import { useKeyboardViewport } from '../ui/useKeyboardViewport';
import { vibrateFor } from '../ui/vibrate';
import { gameInfo } from './gameInfo';
import {
  answersOnTouch,
  answersToFind,
  choiceState,
  toggleChoice,
  validateButton,
} from './quizStates';
import { ResultsScreen } from './ResultsScreen';
import './QuizScreen.css';

/** Quiz express : durée d'affichage des états des propositions avant la question suivante. */
const EXPRESS_PAUSE_MS = 700;

type Phase =
  | { kind: 'playing'; round: number }
  | { kind: 'results'; round: number; session: Session; newRecord: boolean };

/** Quiz express, dans la barre : « 3 justes ». */
function correctLabel(n: number): string {
  return `${n}${NBSP}${n >= 2 ? 'justes' : 'juste'}`;
}

/** Nom affiché du jeu : « Focus ligne 7 » pour un jeu par ligne. */
function lineObjName(
  name: string,
  config: GameConfig,
  net: ScopedNetwork,
  line: string | undefined,
): string {
  const l = config.perLine && line ? net.line(line) : undefined;
  return l ? `${name} ${lineTag(l.label, l.mode)}` : name;
}

/** Graine d'une partie : au hasard, une nouvelle à chaque partie. */
function randomSeed(): number {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return values[0];
}

/** Revient en arrière si l'on vient de l'appli, sinon va à l'accueil. */
function useGoHome(): () => void {
  const navigate = useNavigate();
  return () => {
    if ((window.history.state as { idx?: number } | null)?.idx) void navigate(-1);
    else void navigate('/', { replace: true });
  };
}

/** Partie de quiz : /jeu/:gameId (docs/jeux.md, Partie ; maquettes 2, 2 bis et 3). */
export function QuizScreen() {
  const { gameId = '' } = useParams();
  const info = gameInfo(gameId);
  const state = useNetwork();
  const settings = useSettings();
  const goHome = useGoHome();
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>({ kind: 'playing', round: 0 });
  // Défi du jour : le jour est fixé à l'ouverture de l'écran (une partie commencée avant
  // minuit reste celle de ce jour-là).
  const [today] = useState(() => parisDay(new Date()));

  // La ligne a son propre écran (/ligne/:lineId).
  if (!info || !isQuizGame(info.id)) return <Navigate to="/" replace />;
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

  const config: GameConfig = games[info.id];
  // Défi du jour : le même pour tous, donc toujours sur le Métro et en Choix.
  const net = scopeNetwork(state.network.network, config.daily ? 'base' : settings.scope);
  const mode = config.daily ? 'choix' : settings.games[info.id].mode;
  const day = config.daily ? today : undefined;
  const gameName = day
    ? `Défi du ${dayLabel(day)}`
    : lineObjName(info.name, config, net, settings.games[info.id].line);
  // Focus ligne : la ligne choisie dans la feuille de lancement, qui doit être du périmètre.
  const line = config.perLine ? settings.games[info.id].line : undefined;
  const lineObj = line ? net.line(line) : undefined;
  if (config.perLine && !lineObj) return <Navigate to="/" replace />;

  // Défi du jour : déjà commencé aujourd'hui ? On reprend ses réponses (même défi seulement).
  const savedDaily = appStore.getState().progress.daily;
  const saved = day && savedDaily?.day === day ? savedDaily : undefined;
  const resumed = day && saved ? replayAnswers(dailySession(net, day), saved) : undefined;
  // Défi commencé, mais les données ont changé depuis : on ne le recommence pas à zéro.
  if (day && phase.kind === 'playing' && saved && !resumed) {
    return (
      <main className="quiz quiz--message">
        <p className="quiz__message">
          {saved.done
            ? 'Tu as déjà joué le défi du jour. Nouveau défi demain.'
            : 'Le défi a changé depuis ta dernière réponse (mise à jour de l’appli). Nouveau défi demain.'}
        </p>
        <PrimaryButton onClick={goHome}>Accueil</PrimaryButton>
      </main>
    );
  }
  // Déjà joué aujourd'hui : on revoit l'écran de fin, sans rejouer.
  if (day && phase.kind === 'playing' && saved?.done && resumed) {
    const restored = resumed;
    return (
      <ResultsScreen
        gameName={gameName}
        session={restored}
        newRecord={false}
        streak={displayedStreak(appStore.getState().progress.streak, today)}
        net={net}
        note="Nouveau défi demain."
        onHome={goHome}
      />
    );
  }

  if (phase.kind === 'results') {
    const { progress } = appStore.getState();
    const lineStations = lineObj ? net.stationsOf(lineObj.id) : [];
    const mastered = lineStations.filter((s) => isMastered(progress.mastery, s.id)).length;
    return (
      <ResultsScreen
        gameName={gameName}
        session={phase.session}
        newRecord={phase.newRecord}
        streak={displayedStreak(progress.streak, parisDay(new Date()))}
        net={net}
        timeLimit={config.timeLimit}
        note={
          lineObj
            ? `Tu maîtrises ${mastered} des ${lineStations.length}${NBSP}stations ${ofLine(lineObj)}.`
            : day
              ? 'Nouveau défi demain.'
              : undefined
        }
        onReplay={day ? undefined : () => setPhase({ kind: 'playing', round: phase.round + 1 })}
        // Focus ligne : on enchaîne sur La ligne, avec la même ligne (qui devient « Ma ligne »).
        extra={
          lineObj
            ? {
                label: `Jouer La ligne ${lineTag(lineObj.label, lineObj.mode)}`,
                onClick: () => {
                  setGameLine(LINE_GAME_ID, lineObj.id);
                  void navigate(`/ligne/${lineObj.id}`, { replace: true });
                },
              }
            : undefined
        }
        onHome={goHome}
      />
    );
  }
  return (
    <QuizGame
      key={phase.round}
      config={config}
      // Le périmètre, le mode et la ligne sont lus au début de la partie, puis ne bougent plus.
      net={net}
      mode={mode}
      line={line}
      day={day}
      resume={resumed ?? undefined}
      onFinish={(session, durationMs) => {
        // Quiz express sans aucune réponse : rien à enregistrer.
        const newRecord = session.questions.length > 0 ? saveFinishedGame(session) : false;
        if (session.questions.length > 0) {
          queueFinishedGame({
            game: day
              ? { game: 'defi-du-jour' as const, day }
              : line
                ? { game: 'focus-ligne', line, mode, scope: settings.scope }
                : { game: config.id, mode, scope: settings.scope },
            score: sessionScore(session),
            durationMs,
          });
        }
        setPhase({ kind: 'results', round: phase.round, session, newRecord });
      }}
      onQuit={goHome}
    />
  );
}

interface QuizGameProps {
  config: GameConfig;
  net: ScopedNetwork;
  mode: AnswerMode;
  /** Ligne choisie (Focus ligne). */
  line?: string;
  /** Défi du jour : le jour, d'où vient la graine. */
  day?: string;
  /** Défi du jour commencé : la partie avec les réponses déjà données. */
  resume?: Session;
  /** `durationMs` : temps de la partie, de l'ouverture de l'écran à la fin. */
  onFinish: (session: Session, durationMs: number) => void;
  onQuit: () => void;
}

function QuizGame(props: QuizGameProps) {
  const { config, onFinish, onQuit } = props;
  useKeyboardViewport();
  const settings = useSettings();
  const [{ net, session: initial }] = useState(() => ({
    net: props.net,
    session:
      props.day !== undefined
        ? (props.resume ?? dailySession(props.net, props.day))
        : createSession({
            config,
            net: props.net,
            mode: props.mode,
            line: props.line,
            rng: createRng(randomSeed()),
            mastery: appStore.getState().progress.mastery,
          }),
  }));
  const [session, setSession] = useState(initial);
  // Défi du jour repris : la première question sans réponse (ou la dernière, déjà répondue,
  // pour toucher « Voir le résultat »).
  const [index, setIndex] = useState(() =>
    Math.min(initial.results.length, Math.max(0, initial.questions.length - 1)),
  );
  const [selected, setSelected] = useState<string[]>([]);
  const [typedIds, setTypedIds] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [notice, setNotice] = useState<{ notice: SaisieNotice; count: number } | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const finishing = useRef(false);

  const question = session.questions[index];
  const result = session.results[index];
  const total = session.questions.length;
  const finished = isFinished(session);
  const limit = config.timeLimit;

  // Quitter en cours de partie (✕ ou bouton retour du téléphone) demande confirmation. Pas
  // de partie (aucune question) ou partie toute jouée : rien à confirmer.
  const blocker = useBlocker(() => !finishing.current && question !== undefined && !finished);

  // Première question en Saisie : le champ a le focus (le clavier s'ouvre sur Android).
  useEffect(() => {
    field.current?.focus();
  }, []);

  // Quiz express : le chrono se recalcule sur l'heure réelle, plusieurs fois par seconde et
  // au retour au premier plan (domain/session.ts, timeLeftMs).
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(startedAt);
  useEffect(() => {
    if (limit === undefined) return;
    // Une horloge qui recule ne rend pas de temps : on garde l'heure la plus avancée.
    const tick = () => setNow((n) => Math.max(n, Date.now()));
    const timer = window.setInterval(tick, 100);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [limit]);
  const msLeft = limit === undefined ? undefined : timeLeftMs(startedAt, now, limit);

  const timeUp = useEffectEvent(() => {
    if (finishing.current) return;
    finishing.current = true;
    if (blocker.state === 'blocked') blocker.reset?.();
    onFinish(stopSession(session), Date.now() - startedAt);
  });
  useEffect(() => {
    if (msLeft === 0) timeUp();
  }, [msLeft]);

  // Quiz express : pas de panneau d'explication, la question suivante arrive seule.
  const autoNext = useEffectEvent(() => goNext());
  useEffect(() => {
    if (limit === undefined || !result) return;
    const timer = window.setTimeout(autoNext, EXPRESS_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [limit, result]);

  if (!question) {
    return (
      <main className="quiz quiz--message">
        <p className="quiz__message">Pas de question possible avec ce réseau.</p>
        <PrimaryButton onClick={onQuit}>Accueil</PrimaryButton>
      </main>
    );
  }

  const answer = (ids: string[]) => {
    if (finishing.current || result) return;
    const next = answerCurrent(session, { ids });
    setSession(next);
    // Défi du jour : chaque réponse est gardée tout de suite (on ne peut pas la changer en
    // quittant puis en recommençant).
    if (config.daily) saveDailyAnswers(next);
    const { verdict } = next.results[index];
    vibrateFor(verdict.outcome, settings.vibrations);
    // Quiz express : pas de panneau, donc on annonce seulement le résultat.
    if (limit !== undefined) {
      announce(feedbackTitle(verdict.outcome, verdict.found.length, answersToFind(question)));
    }
  };

  function goNext() {
    if (finishing.current) return;
    if (index + 1 >= total) {
      finishing.current = true;
      onFinish(session, Date.now() - startedAt);
      return;
    }
    // Synchrone : le champ de la question suivante existe tout de suite, et le focus donné
    // dans le geste de l'utilisateur rouvre le clavier sur iOS.
    flushSync(() => {
      setIndex(index + 1);
      setSelected([]);
      setTypedIds([]);
      setText('');
      setNotice(null);
    });
    field.current?.focus();
    body.current?.scrollTo({ top: 0 });
  }

  const onTyped = (value: string) => {
    const outcome = submitTyped(question, net, typedIds, value);
    if (outcome.kind === 'trouvee' || outcome.kind === 'fausse') {
      const ids = [...typedIds, outcome.stationId];
      setTypedIds(ids);
      setText('');
      const progress = saisieProgress(question, ids);
      if (outcome.kind === 'fausse') {
        setNotice({ notice: outcome.notice, count: (notice?.count ?? 0) + 1 });
      } else {
        // Le bandeau reste tant qu'il y a une erreur : il rappelle qu'à la deuxième, c'est fini.
        if (progress.errors.length === 0) setNotice(null);
        announce(`Trouvée${NBSP}: ${net.station(outcome.stationId)?.name ?? ''}.`);
      }
      if (progress.done) answer(ids);
      return;
    }
    if (outcome.kind === 'deja') setText('');
    setNotice({ notice: outcome.notice, count: (notice?.count ?? 0) + 1 });
  };

  const errors = saisieProgress(question, typedIds).errors.length;
  const outcomes = session.results.map((r) => r.verdict.outcome);
  const validate = validateButton(question, selected);
  const isLast = index + 1 >= total;

  return (
    <main className="quiz">
      <div className="quiz__inner">
        <QuizBar
          results={outcomes}
          total={total}
          points={sessionScore(session)}
          pointsText={config.scoring === 'count' ? correctLabel(sessionScore(session)) : undefined}
          // Partie toute jouée : ✕ mène au résultat, pour ne pas perdre la partie.
          onQuit={finished ? goNext : onQuit}
          timeLeft={
            limit === undefined || msLeft === undefined ? undefined : msLeft / (limit * 1000)
          }
          secondsLeft={msLeft === undefined ? undefined : Math.ceil(msLeft / 1000)}
        />
        <div className="quiz__body" ref={body}>
          <QuestionView
            question={question}
            net={net}
            selected={selected}
            typedIds={typedIds}
            verdict={result?.verdict}
            onTouch={(id) => {
              const next = toggleChoice(question, selected, id);
              setSelected(next);
              if (answersOnTouch(question)) answer(next);
            }}
          />
          {question.input.kind === 'text' && !result && notice && (
            <AttemptNotice
              key={notice.count}
              id="quiz-notice"
              reason={notice.notice.reason}
              detail={notice.notice.detail}
              errors={errors}
              maxErrors={MAX_SAISIE_ERRORS}
              onSkip={() => answer(typedIds)}
            />
          )}
        </div>
        <div className="quiz__foot">
          {result && limit === undefined && (
            <FeedbackPanel
              outcome={result.verdict.outcome}
              title={feedbackTitle(
                result.verdict.outcome,
                result.verdict.found.length,
                answersToFind(question),
              )}
              explanation={question.explain(result.verdict)}
              onNext={goNext}
              nextLabel={isLast ? 'Voir le résultat' : 'Question suivante'}
            />
          )}
          {question.input.kind === 'text' ? (
            <>
              {/* Le champ reste en place pendant l'explication : il garde le focus et le
                  clavier ne se ferme pas ; « OK » passe alors à la suite. */}
              <TextAnswerField
                ref={field}
                value={result ? '' : text}
                onChange={result ? () => {} : setText}
                onSubmit={result ? goNext : onTyped}
                onEmptySubmit={result ? goNext : undefined}
                label="Ta réponse"
                placeholder={result ? 'OK pour continuer' : 'Tape une station'}
                describedBy={notice && !result ? 'quiz-notice' : undefined}
              />
              {!result && !notice && (
                <button type="button" className="quiz__skip" onClick={() => answer(typedIds)}>
                  Passer
                </button>
              )}
            </>
          ) : (
            !result &&
            !answersOnTouch(question) && (
              <PrimaryButton disabled={!validate.enabled} onClick={() => answer(selected)}>
                {validate.label}
              </PrimaryButton>
            )
          )}
        </div>
      </div>

      <Sheet
        open={blocker.state === 'blocked'}
        onClose={() => {
          blocker.reset?.();
          field.current?.focus();
        }}
        title={`Quitter${NBSP}?`}
      >
        <p className="quiz__quit-text">
          {config.daily
            ? `Tes réponses sont gardées${NBSP}: tu reprendras le défi là où tu en es.`
            : 'Cette partie ne sera pas comptée.'}
        </p>
        <div className="quiz__quit-buttons">
          <PrimaryButton
            onClick={() => {
              blocker.reset?.();
              field.current?.focus();
            }}
          >
            Continuer la partie
          </PrimaryButton>
          <button type="button" className="quiz__secondary" onClick={() => blocker.proceed?.()}>
            Quitter
          </button>
        </div>
      </Sheet>
    </main>
  );
}

interface QuestionViewProps {
  question: Question;
  net: ScopedNetwork;
  /** Propositions touchées (Choix, grille de pastilles). */
  selected: string[];
  /** Stations reconnues (Saisie). */
  typedIds: string[];
  /** Présent une fois la question répondue. */
  verdict?: Verdict;
  onTouch: (id: string) => void;
}

/** Une question : intitulé, puis propositions, grille ou cases à remplir. */
export function QuestionView({
  question,
  net,
  selected,
  typedIds,
  verdict,
  onTouch,
}: QuestionViewProps) {
  const { prompt, input } = question;
  const pillLine = prompt.pill ? net.line(prompt.pill) : undefined;
  const name = (id: string) => net.station(id)?.name ?? id;

  return (
    <>
      {prompt.plate ? (
        <header className="quiz__head">
          <StationPlate name={prompt.plate} />
          <h1 className="quiz__ask">{prompt.text}</h1>
        </header>
      ) : (
        <header className="quiz__head">
          {pillLine && (
            <LinePill
              label={pillLine.label}
              color={pillLine.color}
              textColor={pillLine.textColor}
              size={76}
              mode={pillLine.mode}
            />
          )}
          <h1 className="quiz__title">{prompt.text}</h1>
          {prompt.hint && <p className="quiz__hint">{prompt.hint}</p>}
        </header>
      )}

      {input.kind === 'options' && (
        <ul
          className={`quiz__options ${input.options.every((o) => net.line(o.id)) ? 'quiz__options--lines' : ''}`}
          aria-label="Propositions"
        >
          {input.options.map((option) => {
            const line = net.line(option.id);
            return (
              <li key={option.id}>
                <OptionButton
                  state={choiceState(question, option.id, selected, verdict)}
                  onClick={() => onTouch(option.id)}
                >
                  {line ? (
                    <LinePill
                      label={line.label}
                      color={line.color}
                      textColor={line.textColor}
                      size={36}
                      mode={line.mode}
                    />
                  ) : (
                    option.label
                  )}
                </OptionButton>
              </li>
            );
          })}
        </ul>
      )}

      {input.kind === 'pills' && (
        <PillGrid
          label="Lignes à choisir"
          lines={input.lineIds.map((id) => net.line(id)).filter((l) => l !== undefined)}
          states={Object.fromEntries(
            input.lineIds.map((id) => [id, choiceState(question, id, selected, verdict)]),
          )}
          onToggle={onTouch}
        />
      )}

      {input.kind === 'text' && (
        <AnswerSlots
          slots={Array.from({ length: input.slots }, (_, i) => {
            const found = (verdict?.found ??
              typedIds.filter((id) => question.expected.includes(id)))[i];
            return {
              value: found ? name(found) : undefined,
              placeholder: question.type === 'terminus-de-ligne' ? `Terminus ${i + 1}` : 'Station',
            };
          })}
        />
      )}
    </>
  );
}
