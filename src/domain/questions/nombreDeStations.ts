// Q8 · nombre-de-stations (docs/jeux.md, Catalogue) : « Combien de stations compte la ligne 7 ? »
// Quatre fourchettes de 5, dont une contient la réponse. Mode Choix seulement.

import type { Line } from '../network';
import { firstBuilt } from './pick';
import type { Generator, Question } from './types';
import { NBSP, capitalize, theLine } from './wording';

/** Nombre de fourchettes proposées. */
const OPTIONS = 4;
/** Largeur d'une fourchette : « 20 à 24 ». */
export const RANGE = 5;

const keyOf = (line: Line) => `nombre-de-stations:${line.id}`;

/** Identifiant d'une fourchette : « 20-24 ». */
export const rangeId = (start: number) => `${start}-${start + RANGE - 1}`;

export const nombreDeStations: Generator = (ctx) => {
  if (ctx.mode !== 'choix') return null;
  const lines = ctx.net.lines.filter(
    (l) => (ctx.line === undefined || l.id === ctx.line) && !ctx.exclude.has(keyOf(l)),
  );
  return firstBuilt(
    ctx.rng,
    lines,
    (l) => ctx.weights({ kind: 'line', lineId: l.id }),
    (line): Question | null => {
      // Stations distinctes, toutes branches comprises.
      const n = line.stationIds.length;
      const own = Math.floor(n / RANGE) * RANGE;
      // Les fourchettes commencent à 5 au moins : « 0 à 4 » n'aurait pas de sens.
      const lowest = Math.max(RANGE, own - RANGE * (OPTIONS - 1));
      if (own < lowest) return null;
      const first = lowest + RANGE * ctx.rng.int(Math.floor((own - lowest) / RANGE) + 1);
      const starts = Array.from({ length: OPTIONS }, (_, i) => first + i * RANGE);
      const forked = line.terminus.length > 2;
      return {
        key: keyOf(line),
        type: 'nombre-de-stations',
        subject: { kind: 'line', lineId: line.id },
        prompt: { text: `Combien de stations compte ${theLine(line)}${NBSP}?`, pill: line.id },
        input: {
          kind: 'options',
          options: starts.map((s) => ({ id: rangeId(s), label: `${s} à ${s + RANGE - 1}` })),
          select: 'one',
        },
        expected: [rangeId(own)],
        explain: () =>
          `${capitalize(theLine(line))} compte ${n}${NBSP}stations${forked ? ', toutes branches comprises' : ''}.`,
      };
    },
  );
};
