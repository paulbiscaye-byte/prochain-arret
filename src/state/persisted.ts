// Ce qui est enregistré sur le téléphone (docs/architecture.md, État persistant), et la
// remise en ordre de ce qu'on relit : une valeur invalide reprend sa valeur par défaut, sans
// erreur. Aucune API du navigateur ici : c'est testé sans navigateur.

import type { Scope } from '../domain/network';
import type { AnswerMode } from '../domain/questions/types';
import type { BestScore, Progress } from '../domain/session';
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
    Object.entries(isObj(raw.records) ? raw.records : {}).filter(
      (e): e is [string, BestScore] =>
        isObj(e[1]) && typeof e[1].score === 'number' && e[1].score >= 0 && isDay(e[1].day),
    ),
  );
  return {
    mastery,
    records,
    streak: cleanStreak(raw.streak),
    played: isCount(raw.played) ? raw.played : 0,
  };
}

/** Remet en ordre un état relu (format v1) : ce qui est invalide reprend sa valeur par défaut. */
export function cleanPersisted(raw: unknown): Persisted {
  const obj = isObj(raw) ? raw : {};
  return { settings: cleanSettings(obj.settings), progress: cleanProgress(obj.progress) };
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
