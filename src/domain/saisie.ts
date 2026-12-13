// Une entrée tapée en mode Saisie (docs/jeux.md, Mode de réponse : Choix ou Saisie) :
// reconnaissance de la station, puis ce qu'elle devient pour la question en cours.

import { match } from './match';
import type { Question } from './questions/types';
import { NBSP, joinFr, linesPhrase, shortLine } from './questions/wording';
import { classifyTyped } from './scoring';
import type { ScopedNetwork } from './scope';

/** Bandeau d'erreur ou de retour : raison en gras, puis la suite de la phrase. */
export interface SaisieNotice {
  reason: string;
  detail: string;
}

export type TypedOutcome =
  /** Bonne réponse : on l'ajoute. `typed` est l'entrée corrigée, s'il y avait une faute. */
  | { kind: 'trouvee'; stationId: string; typed?: string }
  /** Station réelle mais fausse : on l'ajoute, c'est une erreur. */
  | { kind: 'fausse'; stationId: string; notice: SaisieNotice }
  /** Rien à ajouter, pas d'erreur : déjà donnée, inconnue ou ambiguë. */
  | { kind: 'deja' | 'inconnue' | 'ambigu'; notice: SaisieNotice };

/** Au-delà, la liste des stations possibles est coupée. */
const MAX_LISTED = 4;

/** Ce que dit le bandeau pour une station réelle mais fausse. */
export function wrongNotice(
  question: Question,
  net: ScopedNetwork,
  stationId: string,
): SaisieNotice {
  const name = net.station(stationId)?.name ?? stationId;
  const lines = net.linesOf(stationId);
  if (question.type === 'terminus-de-ligne' && question.subject.kind === 'terminus') {
    const own = question.wrongNote?.(stationId) ?? null;
    const line = net.line(question.subject.lineId);
    const detail =
      own ??
      (line
        ? `${name} n’est pas sur ${shortLine(line)} (${linesPhrase(lines)}).`
        : `${name}${NBSP}: ${linesPhrase(lines)}.`);
    return { reason: `Pas un terminus${NBSP}:`, detail };
  }
  const own = question.wrongNote?.(stationId) ?? null;
  return {
    reason: `Pas la bonne station${NBSP}:`,
    detail: own ?? `${name}${NBSP}: ${linesPhrase(lines)}.`,
  };
}

/**
 * Juge une entrée tapée, d'après les stations déjà données (`ids`). Les candidats sont les
 * stations de `question.input.candidates` (tout le périmètre). Une entrée qui n'est aucune
 * station, ou plusieurs à la fois, ne compte pas comme une erreur.
 */
export function submitTyped(
  question: Question,
  net: ScopedNetwork,
  ids: readonly string[],
  typed: string,
): TypedOutcome {
  const ids0 = question.input.kind === 'text' ? question.input.candidates : [];
  const candidates = ids0.map((id) => net.station(id)).filter((s) => s !== undefined);
  const result = match(typed, candidates);

  if (result.kind === 'aucun') {
    return {
      kind: 'inconnue',
      notice: { reason: `Station inconnue${NBSP}:`, detail: 'vérifie l’orthographe.' },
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
  const typedShown = result.kind === 'corrige' ? result.typed.trim() : undefined;
  switch (classifyTyped(question, ids, station.id)) {
    case 'deja':
      return {
        kind: 'deja',
        notice: {
          reason: question.expected.includes(station.id)
            ? `Déjà trouvée${NBSP}:`
            : `Déjà tapée${NBSP}:`,
          detail: `${station.name}.`,
        },
      };
    case 'trouvee':
      return { kind: 'trouvee', stationId: station.id, typed: typedShown };
    case 'fausse':
      return {
        kind: 'fausse',
        stationId: station.id,
        notice: wrongNotice(question, net, station.id),
      };
  }
}
