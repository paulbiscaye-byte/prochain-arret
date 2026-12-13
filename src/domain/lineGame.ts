// La ligne (docs/jeux.md, 5. La ligne) : on cite toutes les stations d'une ligne en les
// tapant. Reconnaissance des entrées, fin (tout trouvé ou « Je sèche »), score, record par
// ligne et ce que la partie change à la progression.

import { applyOutcome } from './mastery';
import { match } from './match';
import { normalize } from './normalize';
import { NBSP, joinFr, linesPhrase, shortLine } from './questions/wording';
import type { ScopedNetwork } from './scope';
import type { BestScore, Progress } from './session';
import { extendStreak } from './streak';

/** Préfixe de la clé du record d'une ligne : « ligne:M7 ». */
export const LINE_RECORD_PREFIX = 'ligne';

export function lineRecordKey(lineId: string): string {
  return `${LINE_RECORD_PREFIX}:${lineId}`;
}

export interface LineGame {
  lineId: string;
  /** Les stations de la ligne, dans l'ordre de `stationIds`. */
  stationIds: string[];
  /** Les stations trouvées, dans l'ordre où on les a trouvées. */
  found: string[];
  /** Les stations révélées par « Je sèche » : chacune compte comme une erreur. */
  missed: string[];
  /** Heure du début, en millisecondes (horloge de l'appelant). */
  startedAt: number;
  /** Heure de la fin, une fois la partie finie. */
  endedAt?: number;
}

/** Bandeau de retour : raison en gras, puis la suite de la phrase. */
export interface LineNotice {
  reason: string;
  detail: string;
}

export type LineOutcome =
  /** Station de la ligne pas encore trouvée. `typed` : l'entrée, si elle a été corrigée. */
  | { kind: 'trouvee'; stationId: string; typed?: string }
  /** Déjà trouvée : le plan défile jusqu'à elle. */
  | { kind: 'deja'; stationId: string; notice: LineNotice }
  /** Station réelle, mais pas sur cette ligne : rien n'est perdu. */
  | { kind: 'ailleurs'; stationId: string; notice: LineNotice }
  /** Aucune station, ou plusieurs à la fois. */
  | { kind: 'inconnue' | 'ambigu'; notice: LineNotice };

/** Au-delà, la liste des stations possibles est coupée. */
const MAX_LISTED = 4;

export function createLineGame(net: ScopedNetwork, lineId: string, now: number): LineGame {
  const line = net.line(lineId);
  if (!line) throw new Error(`La ligne ${lineId} n’est pas dans le réseau.`);
  return {
    lineId,
    stationIds: net.stationsOf(lineId).map((s) => s.id),
    found: [],
    missed: [],
    startedAt: now,
  };
}

export function isLineGameOver(game: LineGame): boolean {
  return game.endedAt !== undefined;
}

/** Les stations de la ligne pas encore trouvées. */
export function remainingStations(game: LineGame): string[] {
  return game.stationIds.filter((id) => !game.found.includes(id) && !game.missed.includes(id));
}

/** Les formes acceptées d'une station : son nom normalisé et ses alias. */
function forms(net: ScopedNetwork, stationId: string): string[] {
  const station = net.station(stationId);
  return station ? [normalize(station.name), ...station.aliases] : [];
}

/**
 * Validation automatique, à chaque frappe : la station de la ligne, pas encore trouvée, dont
 * le nom ou un alias est exactement le texte normalisé. Rien si une autre station de la ligne
 * à trouver commence par ce texte suivi d'un mot (on attend la suite, ou la touche Entrée).
 */
export function autoMatch(game: LineGame, net: ScopedNetwork, text: string): string | null {
  if (isLineGameOver(game)) return null;
  const typed = normalize(text);
  if (typed === '') return null;
  const remaining = remainingStations(game);
  const hits = remaining.filter((id) => forms(net, id).includes(typed));
  if (hits.length !== 1) return null;
  const longer = remaining.some(
    (id) => id !== hits[0] && forms(net, id).some((f) => f.startsWith(`${typed} `)),
  );
  return longer ? null : hits[0];
}

/**
 * Juge une entrée validée par la touche Entrée. Les candidats sont toutes les stations du
 * périmètre, pour pouvoir dire « Gare du Nord n'est pas sur la 7 (lignes 4 et 5) ».
 */
export function submitLineEntry(game: LineGame, net: ScopedNetwork, text: string): LineOutcome {
  const line = net.line(game.lineId);
  const result = match(text, net.stations);
  if (result.kind === 'aucun') {
    return {
      kind: 'inconnue',
      notice: { reason: `Station inconnue${NBSP}:`, detail: 'vérifie l’orthographe.' },
    };
  }
  if (result.kind === 'ambigu' && result.stations.length === 1) {
    // Un mot d'un seul nom, qui n'est pas un alias (« aragon ») : on demande le nom entier.
    return {
      kind: 'ambigu',
      notice: {
        reason: `Nom incomplet${NBSP}:`,
        detail: `tape le nom en entier (${result.stations[0].name}).`,
      },
    };
  }
  if (result.kind === 'ambigu') {
    const names = result.stations.map((s) => s.name);
    const shown =
      names.length > MAX_LISTED ? `${names.slice(0, MAX_LISTED).join(', ')}…` : joinFr(names);
    return {
      kind: 'ambigu',
      notice: { reason: `Plusieurs stations${NBSP}:`, detail: `${shown}. Précise ta réponse.` },
    };
  }
  const station = result.station;
  if (game.found.includes(station.id)) {
    return {
      kind: 'deja',
      stationId: station.id,
      notice: { reason: `Déjà trouvée${NBSP}:`, detail: `${station.name}.` },
    };
  }
  if (!game.stationIds.includes(station.id)) {
    const where = line ? shortLine(line) : game.lineId;
    return {
      kind: 'ailleurs',
      stationId: station.id,
      notice: {
        reason: `Pas sur cette ligne${NBSP}:`,
        detail: `${station.name} n’est pas sur ${where} (${linesPhrase(net.linesOf(station.id))}).`,
      },
    };
  }
  return {
    kind: 'trouvee',
    stationId: station.id,
    typed: result.kind === 'corrige' ? result.typed.trim() : undefined,
  };
}

/** Ajoute une station trouvée. La partie finit quand toutes le sont. */
export function addFound(game: LineGame, stationId: string, now: number): LineGame {
  if (
    isLineGameOver(game) ||
    !game.stationIds.includes(stationId) ||
    game.found.includes(stationId)
  ) {
    return game;
  }
  const found = [...game.found, stationId];
  const done = found.length === game.stationIds.length;
  return { ...game, found, endedAt: done ? Math.max(now, game.startedAt) : undefined };
}

/** « Je sèche » : les stations manquantes sont révélées, et la partie est finie. */
export function giveUp(game: LineGame, now: number): LineGame {
  if (isLineGameOver(game)) return game;
  return { ...game, missed: remainingStations(game), endedAt: Math.max(now, game.startedAt) };
}

/** Temps écoulé, en millisecondes : jusqu'à la fin, ou jusqu'à `now` pendant la partie. */
export function elapsedMs(game: LineGame, now: number): number {
  return Math.max(0, (game.endedAt ?? now) - game.startedAt);
}

/** « 06:12 », « 1:02:05 » au-delà d'une heure. */
export function clockLabel(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
}

/**
 * Le record d'une ligne : le plus grand nombre de stations trouvées, puis le temps le plus
 * court. La toute première partie n'est un record que si au moins une station est trouvée.
 */
export function isBetterLineScore(
  best: BestScore | undefined,
  found: number,
  timeMs: number,
): boolean {
  if (best === undefined) return found > 0;
  if (found !== best.score) return found > best.score;
  return best.timeMs === undefined || timeMs < best.timeMs;
}

/**
 * Ce qu'une partie finie change à la progression : chaque station trouvée compte comme une
 * bonne réponse tapée (+2), chaque station révélée comme une erreur (−1) ; record de la ligne,
 * série de jours et nombre de parties. Une partie quittée avec ✕ ne compte pas.
 */
export function recordLineGame(
  progress: Progress,
  game: LineGame,
  today: string,
): { progress: Progress; newRecord: boolean } {
  if (!isLineGameOver(game)) throw new Error('Une partie non terminée ne compte pas.');
  let mastery = progress.mastery;
  for (const id of game.found) {
    mastery = applyOutcome(mastery, { kind: 'station', id }, 'juste', 'saisie');
  }
  for (const id of game.missed) {
    mastery = applyOutcome(mastery, { kind: 'station', id }, 'faux', 'saisie');
  }
  const key = lineRecordKey(game.lineId);
  const timeMs = elapsedMs(game, game.endedAt ?? game.startedAt);
  const newRecord = isBetterLineScore(progress.records[key], game.found.length, timeMs);
  const records = newRecord
    ? { ...progress.records, [key]: { score: game.found.length, timeMs, day: today } }
    : progress.records;
  return {
    progress: {
      ...progress,
      mastery,
      records,
      streak: extendStreak(progress.streak, today),
      played: progress.played + 1,
    },
    newRecord,
  };
}

/** « 21 / 38 » (feuille de lancement, plan, écran de fin). */
export function lineScoreLabel(found: number, total: number): string {
  return `${found}${NBSP}/${NBSP}${total}`;
}

/**
 * Texte partagé (docs/jeux.md, 5. La ligne) : pas de carrés, une partie n'a pas de questions.
 *
 * Prochain arrêt · La ligne 7
 * 21/38 en 06:12 · série de 5 jours
 * https://<adresse du jeu>
 */
export function lineShareText(params: {
  lineLabel: string;
  found: number;
  total: number;
  timeMs: number;
  streak: number;
  url: string;
}): string {
  const { lineLabel, found, total, timeMs, streak, url } = params;
  const days = `${streak} ${streak >= 2 ? 'jours' : 'jour'}`;
  return [
    `Prochain arrêt · La ligne ${lineLabel}`,
    `${found}/${total} en ${clockLabel(timeMs)} · série de ${days}`,
    url,
  ].join('\n');
}
