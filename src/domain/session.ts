// Déroulé d'une partie de quiz (docs/jeux.md, Partie, Score, Maîtrise et progression, Série) :
// file de questions, réponses, score, puis ce que la partie terminée change à la progression.

import { applyOutcome, weightsFrom, type Mastery } from './mastery';
import { generators } from './questions/registry';
import type { Answer, AnswerMode, Question, QuestionTypeId, Verdict } from './questions/types';
import type { Rng } from './rng';
import { judge, POINTS } from './scoring';
import type { ScopedNetwork } from './scope';
import { extendStreak, type Streak } from './streak';

/** Configuration d'un jeu du moteur de questions (src/games/). */
export interface GameConfig {
  id: string;
  /**
   * Types de questions et leur part, ex. 70 % de Q1 et 30 % de Q2. `or` : chaque question de
   * cette part est, au hasard, de ce type ou d'un de ces autres types (Focus ligne : Q4 ou Q8).
   */
  mix: readonly { type: QuestionTypeId; share: number; or?: readonly QuestionTypeId[] }[];
  /** Nombre de questions d'une partie. */
  questionCount: number;
  modes: readonly AnswerMode[];
  /**
   * Le jeu porte sur une ligne choisie (Focus ligne) : la partie exige une ligne, et le record
   * est gardé par ligne, sous la clé « focus:M7 ».
   */
  perLine?: { recordPrefix: string };
  /**
   * Quiz express : durée de la partie, en secondes. `questionCount` est alors une réserve de
   * questions, pas un nombre à atteindre : la partie s'arrête quand le temps est écoulé.
   */
  timeLimit?: number;
  /** `count` : une bonne réponse vaut 1, « presque » ne vaut rien (Quiz express). */
  scoring?: 'points' | 'count';
  /**
   * Défi du jour : les types dans l'ordre de `mix` (pas mélangés), une partie par jour, pas
   * de record. La graine et le jour sont donnés par l'appelant (domain/daily.ts).
   */
  daily?: boolean;
}

/**
 * Le défi du jour : le jour, les clés des questions tirées (pour vérifier qu'on rejoue bien
 * le même défi), les réponses données, le score, et s'il est terminé. Il est gardé dès la
 * première réponse : une réponse donnée ne peut plus être changée en quittant puis en
 * recommençant.
 */
export interface DailyResult {
  day: string;
  keys: string[];
  answers: string[][];
  score: number;
  done: boolean;
}

/** L'état du défi du jour après chaque réponse (terminé ou non). */
export function dailyResult(session: Session, done: boolean): DailyResult {
  return {
    day: session.day ?? '',
    keys: session.questions.map((q) => q.key),
    answers: session.results.map((r) => r.answer.ids),
    score: sessionScore(session),
    done,
  };
}

/** Meilleur résultat d'un jeu. */
export interface BestScore {
  score: number;
  /** Jour à Paris où il a été fait. */
  day: string;
  /** La ligne : temps de la partie, en millisecondes (départage à égalité de stations). */
  timeMs?: number;
}

/** La progression du joueur (docs/architecture.md, État persistant). */
export interface Progress {
  mastery: Mastery;
  records: Record<string, BestScore>;
  streak: Streak;
  played: number;
  /** Le dernier défi du jour joué. */
  daily?: DailyResult;
}

export interface QuestionResult {
  answer: Answer;
  verdict: Verdict;
  points: number;
}

export interface Session {
  gameId: string;
  mode: AnswerMode;
  /** Ligne choisie (Focus ligne). */
  line?: string;
  /** Clé du record : l'identifiant du jeu, ou « focus:M7 » pour un jeu par ligne. */
  recordKey: string;
  /** `count` : nombre de bonnes réponses, sans demi-point (Quiz express). */
  scoring?: 'points' | 'count';
  /** Défi du jour : le jour à Paris où le défi a été tiré. */
  day?: string;
  questions: Question[];
  /** Un résultat par question répondue, dans l'ordre. */
  results: QuestionResult[];
}

/**
 * Nombre de questions de chaque type : les parts arrondies au plus fort reste, pour que la
 * somme fasse toujours `count` (70 % et 30 % de 10 → 7 et 3).
 */
export function typeQuotas(config: GameConfig): Map<QuestionTypeId, number> {
  const total = config.mix.reduce((sum, m) => sum + m.share, 0);
  const raw = config.mix.map((m) => ({
    type: m.type,
    exact: (m.share / total) * config.questionCount,
  }));
  const quotas = new Map(raw.map((r) => [r.type, Math.floor(r.exact)]));
  let left = config.questionCount - [...quotas.values()].reduce((a, b) => a + b, 0);
  for (const r of [...raw].sort((a, b) => (b.exact % 1) - (a.exact % 1))) {
    if (left-- <= 0) break;
    quotas.set(r.type, quotas.get(r.type)! + 1);
  }
  return quotas;
}

/**
 * Prépare les questions d'une partie, toutes différentes. Les types sont mélangés ; si un
 * type n'a plus rien de sûr à proposer (ou n'existe pas dans ce mode, comme l'intrus en
 * Saisie), on essaie ses autres types (`or`), puis les autres types du jeu, de la plus grosse
 * part à la plus petite. La partie peut donc compter moins de questions si le réseau est
 * trop petit.
 */
export function createSession(params: {
  config: GameConfig;
  net: ScopedNetwork;
  mode: AnswerMode;
  rng: Rng;
  mastery: Mastery;
  line?: string;
  /** Défi du jour : le jour du défi (la graine de `rng` en vient). */
  day?: string;
}): Session {
  const { config, net, mode, rng, mastery, line, day } = params;
  if (config.daily && day === undefined) throw new Error(`${config.id} : il faut le jour`);
  if (!config.modes.includes(mode)) throw new Error(`${config.id} : mode ${mode} non permis`);
  if (config.perLine && (line === undefined || !net.line(line))) {
    throw new Error(`${config.id} : il faut une ligne du réseau`);
  }
  // Chaque question prévue : les types à essayer, dans l'ordre (le type tiré d'abord).
  const planned = [...typeQuotas(config)].flatMap(([type, n]) => {
    const alternatives = [type, ...(config.mix.find((m) => m.type === type)?.or ?? [])];
    return Array.from({ length: n }, () => {
      const drawn = rng.pick(alternatives);
      return [drawn, ...alternatives.filter((t) => t !== drawn)];
    });
  });
  // Défi du jour : de la plus simple à la plus dure, dans l'ordre de `mix`.
  const plan = config.daily ? planned : rng.shuffle(planned);
  const byShare = [...config.mix].sort((a, b) => b.share - a.share).map((m) => m.type);

  const exclude = new Set<string>();
  // Défi du jour : tous les sujets ont le même poids, pour que le défi ne dépende pas du joueur.
  const weights = config.daily ? () => 1 : weightsFrom(mastery);
  const questions: Question[] = [];
  for (const wanted of plan) {
    for (const type of [...wanted, ...byShare.filter((t) => !wanted.includes(t))]) {
      const q = generators[type]({ net, rng, mode, line, weights, exclude });
      if (q !== null && !exclude.has(q.key)) {
        exclude.add(q.key);
        questions.push(q);
        break;
      }
    }
  }
  const recordKey = config.perLine ? `${config.perLine.recordPrefix}:${line}` : config.id;
  return {
    gameId: config.id,
    mode,
    line,
    recordKey,
    scoring: config.scoring,
    day: config.daily ? day : undefined,
    questions,
    results: [],
  };
}

/**
 * Rejoue des réponses enregistrées sur une partie tirée à nouveau (même graine, même jour) :
 * l'écran de fin du défi du jour peut être revu. `null` si elles ne collent plus (données du
 * réseau mises à jour entre-temps).
 */
export function replayAnswers(
  session: Session,
  saved: { keys: readonly string[]; answers: readonly string[][] },
): Session | null {
  const keys = session.questions.map((q) => q.key);
  if (
    keys.length !== saved.keys.length ||
    keys.some((k, i) => k !== saved.keys[i]) ||
    saved.answers.length > keys.length
  ) {
    return null;
  }
  return saved.answers.reduce((s, ids) => answerCurrent(s, { ids: [...ids] }), session);
}

/** La question en cours, ou `undefined` si la partie est finie. */
export function currentQuestion(session: Session): Question | undefined {
  return session.questions[session.results.length];
}

export function isFinished(session: Session): boolean {
  return session.results.length >= session.questions.length;
}

/** Répond à la question en cours. « Passer » en Saisie : les stations tapées jusque-là. */
export function answerCurrent(session: Session, answer: Answer): Session {
  const question = currentQuestion(session);
  if (!question) throw new Error('La partie est déjà finie.');
  const verdict = judge(question, answer);
  const points =
    session.scoring === 'count' ? (verdict.outcome === 'juste' ? 1 : 0) : POINTS[verdict.outcome];
  const result = { answer, verdict, points };
  return { ...session, results: [...session.results, result] };
}

/**
 * Arrête une partie chronométrée : la question en cours, pas encore répondue, est retirée. La
 * partie est alors terminée avec les questions répondues.
 */
export function stopSession(session: Session): Session {
  return { ...session, questions: session.questions.slice(0, session.results.length) };
}

/**
 * Temps qui reste, en millisecondes. Il se calcule sur l'heure réelle depuis le début de la
 * partie, et non en comptant des tops d'horloge : le chrono reste juste même si l'appli
 * passe en arrière-plan (le temps continue de s'écouler) ou si le téléphone ralentit.
 */
export function timeLeftMs(startedAt: number, now: number, limitSeconds: number): number {
  return Math.max(0, Math.min(limitSeconds * 1000, limitSeconds * 1000 - (now - startedAt)));
}

/** Score : sur 10 avec les demi-points, ou nombre de bonnes réponses (Quiz express). */
export function sessionScore(session: Session): number {
  return session.results.reduce((sum, r) => sum + r.points, 0);
}

/**
 * Ce qu'une partie terminée change à la progression : maîtrise de chaque sujet, record du
 * jeu, série de jours et nombre de parties. Une partie abandonnée ne compte pas.
 */
export function recordFinishedGame(
  progress: Progress,
  session: Session,
  today: string,
): { progress: Progress; newRecord: boolean } {
  if (!isFinished(session)) throw new Error('Une partie non terminée ne compte pas.');
  if (session.questions.length === 0) throw new Error('Une partie sans question ne compte pas.');

  let mastery = progress.mastery;
  session.results.forEach((r, i) => {
    mastery = applyOutcome(mastery, session.questions[i].subject, r.verdict.outcome, session.mode);
  });

  const score = sessionScore(session);
  const streak = extendStreak(progress.streak, today);
  const played = progress.played + 1;

  // Défi du jour : pas de record, mais on garde les réponses pour revoir l'écran de fin.
  if (session.day !== undefined) {
    const daily = dailyResult(session, true);
    return { progress: { ...progress, mastery, streak, played, daily }, newRecord: false };
  }

  const best = progress.records[session.recordKey];
  const newRecord = best === undefined ? score > 0 : score > best.score;
  const records = newRecord
    ? { ...progress.records, [session.recordKey]: { score, day: today } }
    : progress.records;

  return {
    progress: { ...progress, mastery, records, streak, played },
    newRecord,
  };
}
