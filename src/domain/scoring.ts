// Jugement d'une réponse et points (docs/jeux.md, Score, et Mode de réponse : Choix ou Saisie).

import type { Answer, Outcome, Question, Verdict } from './questions/types';

/** Points d'une question selon son résultat. */
export const POINTS: Record<Outcome, number> = { juste: 1, presque: 0.5, faux: 0 };

/** Nombre d'erreurs qui arrête une question en Saisie. */
export const MAX_SAISIE_ERRORS = 2;

function unique(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}

/**
 * Juge une réponse.
 *
 * - **Choix unique** : juste ou faux.
 * - **Choix multiple** (Q1, Q2 à plusieurs lignes, Q3) : juste si l'ensemble est exact,
 *   presque s'il y a exactement une erreur. Les lignes rejointes par un couloir (`tolerated`)
 *   ne sont ni exigées ni fautives. Quand il faut toucher **exactement n** propositions,
 *   une proposition fausse prend forcément la place d'une juste : elle compte pour **une**
 *   erreur, pas deux.
 * - **Saisie** : `slots` réponses à trouver. Juste = tout trouvé sans erreur. Presque = tout
 *   trouvé avec une erreur, ou un seul oubli sans erreur (s'il y a au moins une réponse
 *   trouvée). Sinon faux.
 */
export function judge(question: Question, answer: Answer): Verdict {
  const given = unique(answer.ids);
  const expected = new Set(question.expected);
  const tolerated = new Set(question.tolerated ?? []);
  const input = question.input;

  const found = given.filter((id) => expected.has(id));
  const extra = given.filter((id) => !expected.has(id) && !tolerated.has(id));
  const foundSet = new Set(found);
  const missed = question.expected.filter((id) => !foundSet.has(id));

  let outcome: Outcome;
  if (input.kind === 'text') {
    const forgotten = Math.max(0, input.slots - found.length);
    const errors = extra.length;
    if (forgotten === 0 && errors === 0) outcome = 'juste';
    // Un oubli sans erreur n'est « presque » que si on a trouvé quelque chose : passer sans
    // rien taper sur une question à une seule réponse (Q4) est faux.
    else if (
      (errors === 1 && forgotten === 0) ||
      (errors === 0 && forgotten === 1 && found.length > 0)
    ) {
      outcome = 'presque';
    } else outcome = 'faux';
    // Une seule bonne réponse suffit (Q4) : les autres ne sont pas des oublis.
    const shownMissed = found.length >= input.slots ? [] : missed;
    return { outcome, found, missed: shownMissed, extra };
  }

  if (input.select === 'one') {
    outcome = found.length === 1 && extra.length === 0 ? 'juste' : 'faux';
  } else {
    const errors =
      typeof input.select === 'object'
        ? Math.max(missed.length, extra.length)
        : missed.length + extra.length;
    // Comme en Saisie : rien de juste n'est jamais « presque » (Q3 sur une station à une
    // seule ligne, rien coché).
    outcome = errors === 0 ? 'juste' : errors === 1 && found.length > 0 ? 'presque' : 'faux';
  }
  return { outcome, found, missed, extra };
}

/** Où en est une question en Saisie, d'après les stations reconnues dans l'ordre. */
export interface SaisieProgress {
  /** Bonnes réponses trouvées. */
  found: string[];
  /** Stations réelles mais fausses. */
  errors: string[];
  /** La question s'arrête : toutes les réponses trouvées, ou deuxième erreur. */
  done: boolean;
}

export function saisieProgress(question: Question, ids: readonly string[]): SaisieProgress {
  const slots = question.input.kind === 'text' ? question.input.slots : question.expected.length;
  const v = judge(question, { ids: [...ids] });
  return {
    found: v.found,
    errors: v.extra,
    done: v.found.length >= slots || v.extra.length >= MAX_SAISIE_ERRORS,
  };
}

/**
 * Ce que devient une station reconnue en Saisie, avant de l'ajouter à la réponse :
 * `trouvee` (bonne réponse), `deja` (déjà donnée, on ne l'ajoute pas) ou `fausse`.
 */
export function classifyTyped(
  question: Question,
  ids: readonly string[],
  stationId: string,
): 'trouvee' | 'deja' | 'fausse' {
  if (ids.includes(stationId)) return 'deja';
  return question.expected.includes(stationId) ? 'trouvee' : 'fausse';
}

/** Points avec une virgule : « 7,5 ». */
export function formatPoints(points: number): string {
  return String(Math.round(points * 2) / 2).replace('.', ',');
}
