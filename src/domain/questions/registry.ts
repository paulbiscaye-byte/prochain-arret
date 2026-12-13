// Identifiant d'un type de question → son générateur (docs/architecture.md).

import { intrus } from './intrus';
import { ligneDuTerminus } from './ligneDuTerminus';
import { lignesDeStation } from './lignesDeStation';
import { nombreDeStations } from './nombreDeStations';
import { plusGrosseCorrespondance } from './plusGrosseCorrespondance';
import { stationEntreLignes } from './stationEntreLignes';
import { stationSuivante } from './stationSuivante';
import { terminusDeLigne } from './terminusDeLigne';
import type { AnswerMode, Generator, QuestionTypeId } from './types';

export const generators: Record<QuestionTypeId, Generator> = {
  'terminus-de-ligne': terminusDeLigne,
  'ligne-du-terminus': ligneDuTerminus,
  'lignes-de-station': lignesDeStation,
  'station-entre-lignes': stationEntreLignes,
  'station-suivante': stationSuivante,
  intrus,
  'plus-grosse-correspondance': plusGrosseCorrespondance,
  'nombre-de-stations': nombreDeStations,
};

export const questionTypes = Object.keys(generators) as QuestionTypeId[];

/**
 * Modes où chaque type a du sens (docs/jeux.md, Mode de réponse) : l'intrus (Q6) et les
 * fourchettes (Q8) n'existent qu'en Choix. Ailleurs, le générateur rend `null` et la session
 * prend un autre type du jeu.
 */
export function typeModes(type: QuestionTypeId): readonly AnswerMode[] {
  return type === 'intrus' || type === 'nombre-de-stations' ? ['choix'] : ['choix', 'saisie'];
}
