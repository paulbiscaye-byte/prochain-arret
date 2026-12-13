// États des propositions et du bouton « Valider » d'une question en mode Choix
// (docs/jeux.md, Après chaque réponse ; maquettes 2 et 3). Sans React : testé à part.

import type { Question, Selection, Verdict } from '../domain/questions/types';

export type ChoiceState = 'idle' | 'selected' | 'found' | 'wrong' | 'missed' | 'off';

function selectionOf(question: Question): Selection | null {
  return question.input.kind === 'text' ? null : question.input.select;
}

/** État d'une proposition, avant (`verdict` absent) ou après validation. */
export function choiceState(
  question: Question,
  id: string,
  selected: readonly string[],
  verdict?: Verdict,
): ChoiceState {
  const picked = selected.includes(id);
  if (!verdict) return picked ? 'selected' : 'idle';
  if (question.expected.includes(id)) return picked ? 'found' : 'missed';
  if (picked) return question.tolerated?.includes(id) ? 'found' : 'wrong';
  return 'off';
}

/** Touche une proposition : la sélection qui en résulte. */
export function toggleChoice(
  question: Question,
  selected: readonly string[],
  id: string,
): string[] {
  const select = selectionOf(question);
  if (select === null) return [...selected];
  if (selected.includes(id)) return selected.filter((x) => x !== id);
  if (select === 'one') return [id];
  if (typeof select === 'object' && selected.length >= select.exactly) return [...selected];
  return [...selected, id];
}

/** Une seule proposition à toucher : la réponse part dès le toucher, sans « Valider ». */
export function answersOnTouch(question: Question): boolean {
  return selectionOf(question) === 'one';
}

/** Le bouton « Valider » et son libellé : « Valider · 2 sur 3 ». */
export function validateButton(
  question: Question,
  selected: readonly string[],
): { label: string; enabled: boolean } {
  const select = selectionOf(question);
  if (typeof select === 'object' && select !== null) {
    return {
      label: `Valider · ${selected.length} sur ${select.exactly}`,
      enabled: selected.length === select.exactly,
    };
  }
  return { label: 'Valider', enabled: selected.length > 0 };
}

/** Nombre de réponses à trouver, pour le titre « Presque : 4 sur 5 ». */
export function answersToFind(question: Question): number {
  return question.input.kind === 'text' ? question.input.slots : question.expected.length;
}
