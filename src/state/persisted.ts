// Ce qui est enregistré sur le téléphone (docs/architecture.md, État persistant), et la
// remise en ordre de ce qu'on relit : une valeur invalide reprend sa valeur par défaut, sans
// erreur. Aucune API du navigateur ici : c'est testé sans navigateur.

import type { Scope } from '../domain/network';
import type { AnswerMode } from '../domain/questions/types';
import type { BestScore, DailyResult, Progress } from '../domain/session';
import { cleanLeague, type League } from '../domain/league';
import { MAX_LEVEL } from '../domain/mastery';
import { NO_STREAK, type Streak } from '../domain/streak';
import { gameIds, type GameId } from '../games';
import type { Theme } from '../ui/applyTheme';

/** Version actuelle du format enregistré. */
export const PERSIST_VERSION = 1;
/** Clé unique dans `localStorage`. */
export const STORAGE_KEY = 'prochain-arret';

export interface GameSettings {
  mode: AnswerMode;
  /** Ligne choisie (Focus ligne, La ligne). */
  line?: string;
}

export interface Settings {
  scope: Scope;
  theme: Theme;
  vibrations: boolean;
  games: Record<GameId, GameSettings>;
}

export interface Persisted {
  settings: Settings;
  progress: Progress;
  /**
   * Classement entre amis : pseudo, groupe, identifiant du téléphone, file d'envoi. Absent
   * tant que le joueur n'y a pas touché. Pas dans le fichier de sauvegarde.
   */
  league?: League;
}

export function defaultSettings(): Settings {
  return {
    scope: 'base',
    theme: 'jour',
    vibrations: true,
    games: Object.fromEntries(gameIds.map((id) => [id, { mode: 'choix' }])) as Record<
      GameId,
      GameSettings
    >,
  };
}

export function defaultProgress(): Progress {
  return { mastery: {}, records: {}, streak: { ...NO_STREAK }, played: 0 };
}

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const isDay = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
const isCount = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0;

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function cleanSettings(raw: unknown): Settings {
  const d = defaultSettings();
  if (!isObj(raw)) return d;
  const games = isObj(raw.games) ? raw.games : {};
  return {
    scope: oneOf(raw.scope, ['base', 'etendu'], d.scope),
    theme: oneOf(raw.theme, ['jour', 'nuit', 'auto'], d.theme),
    vibrations: typeof raw.vibrations === 'boolean' ? raw.vibrations : d.vibrations,
    games: Object.fromEntries(
      gameIds.map((id) => {
        const g = isObj(games[id]) ? games[id] : {};
        const clean: GameSettings = { mode: oneOf(g.mode, ['choix', 'saisie'], 'choix') };
        if (typeof g.line === 'string') clean.line = g.line;
        return [id, clean];
      }),
    ) as Record<GameId, GameSettings>,
  };
}

function cleanStreak(raw: unknown): Streak {
  if (!isObj(raw) || !isCount(raw.current) || !isCount(raw.best)) return { ...NO_STREAK };
  const lastDay = isDay(raw.lastDay) ? raw.lastDay : '';
  return { current: raw.current, best: Math.max(raw.best, raw.current), lastDay };
}

/** Le dernier défi du jour : gardé seulement s'il est bien formé. */
function cleanDaily(raw: unknown): DailyResult | undefined {
  if (!isObj(raw) || !isDay(raw.day) || typeof raw.score !== 'number' || raw.score < 0) {
    return undefined;
  }
  const { answers, keys } = raw;
  if (
    !Array.isArray(answers) ||
    !answers.every((a) => Array.isArray(a) && a.every((id) => typeof id === 'string')) ||
    !Array.isArray(keys) ||
    !keys.every((k) => typeof k === 'string') ||
    typeof raw.done !== 'boolean'
  ) {
    return undefined;
  }
  return {
    day: raw.day,
    keys: keys as string[],
    answers: answers as string[][],
    score: raw.score,
    done: raw.done,
  };
}

function cleanProgress(raw: unknown): Progress {
  if (!isObj(raw)) return defaultProgress();
  // Les identifiants inconnus (station disparue) sont gardés tels quels : ils sont ignorés à
  // l'affichage et reviennent si la station revient.
  const mastery = Object.fromEntries(
    Object.entries(isObj(raw.mastery) ? raw.mastery : {}).filter(
      (e): e is [string, number] => isCount(e[1]) && e[1] <= MAX_LEVEL,
    ),
  );
  const records = Object.fromEntries(
    Object.entries(isObj(raw.records) ? raw.records : {})
      .filter(
        (e): e is [string, BestScore] =>
          isObj(e[1]) && typeof e[1].score === 'number' && e[1].score >= 0 && isDay(e[1].day),
      )
      .map(([key, r]): [string, BestScore] => {
        // Le temps (La ligne) n'est gardé que s'il est valide.
        const best: BestScore = { score: r.score, day: r.day };
        if (isCount(r.timeMs)) best.timeMs = r.timeMs;
        return [key, best];
      }),
  );
  const progress: Progress = {
    mastery,
    records,
    streak: cleanStreak(raw.streak),
    played: isCount(raw.played) ? raw.played : 0,
  };
  const daily = cleanDaily(raw.daily);
  if (daily) progress.daily = daily;
  return progress;
}

/** Remet en ordre un état relu (format v1) : ce qui est invalide reprend sa valeur par défaut. */
export function cleanPersisted(raw: unknown, now: number = Date.now()): Persisted {
  const obj = isObj(raw) ? raw : {};
  const persisted: Persisted = {
    settings: cleanSettings(obj.settings),
    progress: cleanProgress(obj.progress),
  };
  const league = cleanLeague(obj.league, now);
  if (league) persisted.league = league;
  return persisted;
}

/**
 * Migrations : une fonction par version (`migrate1to2`…), appliquées dans l'ordre. Il n'y a
 * encore que la version 1 : un état d'une version inconnue (plus récente, ou corrompue) est
 * seulement remis en ordre.
 */
const migrations: Record<number, (state: unknown) => unknown> = {};

export function migratePersisted(raw: unknown, fromVersion: number): Persisted {
  let state = raw;
  for (let v = fromVersion; v < PERSIST_VERSION; v++) {
    const step = migrations[v];
    if (step) state = step(state);
  }
  return cleanPersisted(state);
}

/** Marque d'un fichier de sauvegarde, pour reconnaître le nôtre. */
const EXPORT_APP = 'prochain-arret';

/**
 * Fichier de sauvegarde de la progression (« Exporter ma progression ») : le seul moyen de
 * changer de téléphone sans compte. Les réglages n'y sont pas : ils restent ceux du téléphone.
 */
export function exportProgress(progress: Progress, day: string): string {
  return JSON.stringify(
    { app: EXPORT_APP, version: PERSIST_VERSION, exported: day, progress },
    null,
    2,
  );
}

/**
 * Relit un fichier de sauvegarde. Rend `null` si ce n'est pas un fichier de l'appli (ou s'il
 * vient d'une version plus récente) ; sinon la progression, migrée et remise en ordre.
 */
export function importProgress(text: string): Progress | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObj(raw) || raw.app !== EXPORT_APP || !isObj(raw.progress)) return null;
  const version = raw.version;
  if (
    !Number.isInteger(version) ||
    (version as number) < 0 ||
    (version as number) > PERSIST_VERSION
  )
    return null;
  return migratePersisted({ progress: raw.progress }, version as number).progress;
}
