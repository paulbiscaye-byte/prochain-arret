// Identifiant d'un type de question → son générateur (docs/architecture.md).

import { ligneDuTerminus } from './ligneDuTerminus';
import { lignesDeStation } from './lignesDeStation';
import { stationEntreLignes } from './stationEntreLignes';
import { terminusDeLigne } from './terminusDeLigne';
import type { Generator, QuestionTypeId } from './types';

export const generators: Record<QuestionTypeId, Generator> = {
  'terminus-de-ligne': terminusDeLigne,
  'ligne-du-terminus': ligneDuTerminus,
  'lignes-de-station': lignesDeStation,
  'station-entre-lignes': stationEntreLignes,
};

export const questionTypes = Object.keys(generators) as QuestionTypeId[];
