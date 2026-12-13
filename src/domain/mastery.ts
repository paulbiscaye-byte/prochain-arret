// Maîtrise et progression (docs/jeux.md, Maîtrise et progression).

import type { AnswerMode, Outcome, Subject } from './questions/types';
import type { ScopedNetwork } from './scope';

export const MAX_LEVEL = 3;
/** Niveau à partir duquel une station est maîtrisée. */
export const MASTERED_LEVEL = 2;

/** Niveau de maîtrise par sujet : "station:chatelet" ou "terminus:M7" → 0 à 3. */
export type Mastery = Record<string, number>;

/** Clé d'un sujet dans la progression enregistrée. */
export function subjectKey(subject: Subject): string {
  if (subject.kind === 'station') return `station:${subject.id}`;
  return `${subject.kind}:${subject.lineId}`;
}

/** Niveau d'un sujet, 0 s'il n'a jamais été vu (ou si la valeur enregistrée est invalide). */
export function levelOf(mastery: Mastery, subject: Subject): number {
  const level = mastery[subjectKey(subject)];
  return Number.isInteger(level) ? Math.min(MAX_LEVEL, Math.max(0, level)) : 0;
}

/** Poids de tirage : 4 − niveau. Les sujets mal connus reviennent quatre fois plus souvent. */
export function weightsFrom(mastery: Mastery): (subject: Subject) => number {
  return (subject) => MAX_LEVEL + 1 - levelOf(mastery, subject);
}

/**
 * Nouvelle maîtrise après une réponse : juste +1 (+2 en Saisie), au plus 3 ; faux −1, au
 * moins 0 ; presque, rien ne change. Une question sur la ligne entière (Q8) ne change rien.
 */
export function applyOutcome(
  mastery: Mastery,
  subject: Subject,
  outcome: Outcome,
  mode: AnswerMode,
): Mastery {
  if (subject.kind === 'line') return mastery;
  const level = levelOf(mastery, subject);
  const delta = outcome === 'juste' ? (mode === 'saisie' ? 2 : 1) : outcome === 'faux' ? -1 : 0;
  const next = Math.min(MAX_LEVEL, Math.max(0, level + delta));
  return { ...mastery, [subjectKey(subject)]: next };
}

/** Vrai si la station est maîtrisée (niveau 2 ou plus). */
export function isMastered(mastery: Mastery, stationId: string): boolean {
  return levelOf(mastery, { kind: 'station', id: stationId }) >= MASTERED_LEVEL;
}

/**
 * Part des stations du périmètre maîtrisées, entre 0 et 1. Les stations enregistrées qui ne
 * sont plus dans le réseau sont ignorées.
 */
export function masteredShare(mastery: Mastery, net: ScopedNetwork): number {
  if (net.stations.length === 0) return 0;
  const mastered = net.stations.filter((s) => isMastered(mastery, s.id)).length;
  return mastered / net.stations.length;
}

/** Une rangée de la carte de progression : une ligne, un point par station dans son ordre. */
export interface ProgressRow {
  lineId: string;
  /** Vrai si la station de ce rang est maîtrisée. */
  dots: boolean[];
}

/**
 * Carte de progression (docs/jeux.md, Maîtrise et progression) : une rangée par ligne du
 * périmètre. Une station sur plusieurs lignes a le même état dans chaque rangée.
 */
export function progressRows(mastery: Mastery, net: ScopedNetwork): ProgressRow[] {
  return net.lines.map((line) => ({
    lineId: line.id,
    dots: line.stationIds.map((id) => isMastered(mastery, id)),
  }));
}
