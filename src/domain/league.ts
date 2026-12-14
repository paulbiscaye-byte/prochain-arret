// Classement entre amis (docs/architecture.md, Classement entre amis) : pseudo, code de
// groupe, score à envoyer, file d'envoi. Logique pure : l'envoi lui-même est dans
// src/state/league.ts.

import type { Scope } from './network';
import type { AnswerMode } from './questions/types';

/** Lettres et chiffres d'un code de groupe : sans I, L, O, 0 ni 1, qu'on confond. */
export const GROUP_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const GROUP_CODE_LENGTH = 6;
export const PSEUDO_MAX_LENGTH = 20;
/** Nombre de scores gardés au plus dans la file : les plus anciens partent d'abord. */
export const QUEUE_MAX = 100;
/** Bornes acceptées par le serveur (supabase/schema.sql). */
export const SCORE_MAX = 1000;
export const DURATION_MAX_MS = 24 * 60 * 60 * 1000;
export const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** Un score qui attend d'être envoyé : une ligne de la table `scores`. */
export interface PendingScore {
  /** UUID tiré par le téléphone : un score renvoyé n'est enregistré qu'une fois. */
  id: string;
  groupCode: string;
  pseudo: string;
  game: string;
  variant: string;
  score: number;
  durationMs: number;
  /** Heure de la partie, ISO 8601. */
  createdAt: string;
}

/** Ce que le téléphone garde du classement. */
export interface League {
  deviceId: string;
  pseudo: string;
  /** Code du groupe, ou chaîne vide hors groupe. */
  groupCode: string;
  queue: PendingScore[];
}

/** Pseudo nettoyé : espaces en trop retirés, caractères de contrôle enlevés. */
export function cleanPseudo(text: string): string {
  return (
    text
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/** Un pseudo valable : 1 à 20 caractères une fois nettoyé. */
export function isValidPseudo(text: string): boolean {
  const pseudo = cleanPseudo(text);
  return pseudo.length >= 1 && [...pseudo].length <= PSEUDO_MAX_LENGTH;
}

/**
 * Code tapé par un ami : majuscules, sans espaces ni tirets. Rend `null` s'il ne peut pas
 * être un code (longueur, lettre hors de l'alphabet).
 */
export function normalizeGroupCode(text: string): string | null {
  const code = text.toUpperCase().replace(/[\s-]/g, '');
  if (code.length !== GROUP_CODE_LENGTH) return null;
  return [...code].every((c) => GROUP_CODE_ALPHABET.includes(c)) ? code : null;
}

/** Ce qui décrit une partie finie, pour le classement. */
export type FinishedGame =
  | { game: 'la-ligne'; line: string }
  | { game: 'focus-ligne'; line: string; mode: AnswerMode; scope: Scope }
  | { game: 'defi-du-jour'; day: string }
  | { game: string; mode: AnswerMode; scope: Scope };

/**
 * Variante d'un score (docs/architecture.md) : on ne compare que des parties de même
 * variante. `saisie-etendu`, `M7-choix` (Focus ligne), `M7` (La ligne), le jour (défi).
 */
export function scoreVariant(g: FinishedGame): string {
  if ('day' in g) return g.day;
  if ('line' in g) {
    if (!('mode' in g)) return g.line;
    return g.scope === 'etendu' ? `${g.line}-${g.mode}-etendu` : `${g.line}-${g.mode}`;
  }
  return g.scope === 'etendu' ? `${g.mode}-etendu` : g.mode;
}

/** Un score est-il accepté par le serveur ? (mêmes bornes que supabase/schema.sql) */
export function isValidScore(s: PendingScore, now: number): boolean {
  if (
    typeof s.id !== 'string' ||
    typeof s.groupCode !== 'string' ||
    typeof s.pseudo !== 'string' ||
    typeof s.game !== 'string' ||
    typeof s.variant !== 'string' ||
    typeof s.createdAt !== 'string'
  ) {
    return false;
  }
  const at = Date.parse(s.createdAt);
  return (
    /^[0-9a-f-]{36}$/.test(s.id) &&
    normalizeGroupCode(s.groupCode) === s.groupCode &&
    isValidPseudo(s.pseudo) &&
    cleanPseudo(s.pseudo) === s.pseudo &&
    /^[a-z-]{1,32}$/.test(s.game) &&
    /^[A-Za-z0-9-]{1,32}$/.test(s.variant) &&
    Number.isFinite(s.score) &&
    s.score >= 0 &&
    s.score <= SCORE_MAX &&
    Number.isInteger(s.durationMs) &&
    s.durationMs > 0 &&
    s.durationMs <= DURATION_MAX_MS &&
    Number.isFinite(at) &&
    at <= now + 5 * 60 * 1000 &&
    at >= now - MAX_AGE_MS
  );
}

/**
 * Ajoute le score d'une partie finie à la file, si le joueur est dans un groupe. Le score est
 * arrondi au demi-point, la durée au moins d'une milliseconde.
 */
export function enqueueScore(
  league: League,
  params: { id: string; game: FinishedGame; score: number; durationMs: number; now: number },
): League {
  if (!league.groupCode || !isValidPseudo(league.pseudo)) return league;
  const entry: PendingScore = {
    id: params.id,
    groupCode: league.groupCode,
    pseudo: cleanPseudo(league.pseudo),
    game: params.game.game,
    variant: scoreVariant(params.game),
    score: Math.round(params.score * 2) / 2,
    durationMs: Math.min(DURATION_MAX_MS, Math.max(1, Math.round(params.durationMs))),
    createdAt: new Date(params.now).toISOString(),
  };
  if (!isValidScore(entry, params.now)) return league;
  return { ...league, queue: [...league.queue, entry].slice(-QUEUE_MAX) };
}

/** Retire de la file les scores envoyés (ou refusés pour de bon), par identifiant. */
export function removeFromQueue(league: League, ids: readonly string[]): League {
  const gone = new Set(ids);
  return { ...league, queue: league.queue.filter((s) => !gone.has(s.id)) };
}

/** Les scores à envoyer maintenant : les trop vieux ou invalides sont à jeter. */
export function splitQueue(
  queue: readonly PendingScore[],
  now: number,
): { send: PendingScore[]; drop: PendingScore[] } {
  const send: PendingScore[] = [];
  const drop: PendingScore[] = [];
  for (const s of queue) (isValidScore(s, now) ? send : drop).push(s);
  return { send, drop };
}

/** Une ligne de la table `scores`, telle que l'API l'attend. */
export function toRow(s: PendingScore, deviceId: string): Record<string, string | number> {
  return {
    id: s.id,
    group_code: s.groupCode,
    pseudo: s.pseudo,
    device_id: deviceId,
    game: s.game,
    variant: s.variant,
    score: s.score,
    duration_ms: s.durationMs,
    created_at: s.createdAt,
  };
}

/** Codes Postgres d'une valeur refusée par une contrainte : le score ne passera jamais. */
const REJECTED_CODES = new Set(['22P02', '23502', '23514', '22001', '22003', '22007', '22008']);

/**
 * Que faire d'un score après la réponse du serveur :
 * - `sent` : enregistré, ou déjà enregistré (409, même identifiant) ;
 * - `rejected` : refusé pour de bon (valeur invalide, code Postgres d'une contrainte) ;
 * - `skip` : refusé par la règle du groupe (401, 403, 404 : groupe introuvable, heure du
 *   téléphone en avance) ou 400 d'une autre cause (schéma pas à jour) : il reste dans la file,
 *   on passe au suivant ;
 * - `stop` : coupure ou panne du serveur, on réessaiera plus tard.
 */
export function sendOutcome(
  status: number | 'network',
  code?: string,
): 'sent' | 'rejected' | 'skip' | 'stop' {
  if (status === 'network') return 'stop';
  if (status >= 200 && status < 300) return 'sent';
  if (status === 409) return 'sent';
  if ((status === 400 || status === 422) && code !== undefined && REJECTED_CODES.has(code)) {
    return 'rejected';
  }
  if (status >= 400 && status < 500 && status !== 408 && status !== 429) return 'skip';
  return 'stop';
}

/** La remise en ordre d'un état `league` relu : `undefined` s'il n'est pas utilisable. */
export function cleanLeague(raw: unknown, now: number): League | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  if (typeof r.deviceId !== 'string' || !/^[0-9a-f-]{36}$/.test(r.deviceId)) return undefined;
  const pseudo =
    typeof r.pseudo === 'string' && isValidPseudo(r.pseudo) ? cleanPseudo(r.pseudo) : '';
  const groupCode =
    typeof r.groupCode === 'string' && normalizeGroupCode(r.groupCode) === r.groupCode
      ? r.groupCode
      : '';
  const queue = Array.isArray(r.queue)
    ? (r.queue as unknown[])
        .filter(
          (s): s is PendingScore =>
            typeof s === 'object' && s !== null && isValidScore(s as PendingScore, now),
        )
        .map((s) => ({
          id: s.id,
          groupCode: s.groupCode,
          pseudo: s.pseudo,
          game: s.game,
          variant: s.variant,
          score: s.score,
          durationMs: s.durationMs,
          createdAt: s.createdAt,
        }))
        .slice(-QUEUE_MAX)
    : [];
  return { deviceId: r.deviceId, pseudo, groupCode, queue };
}
