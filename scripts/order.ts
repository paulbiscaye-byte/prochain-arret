// L'ordre des stations d'une ligne, déduit des trajets (docs/donnees.md, étape 4).
// Une « séquence » est la suite des stations d'un trajet, dans le sens où il la parcourt.
import type { Line } from '../src/domain/network.ts';

export type LineOrder = Required<Pick<Line, 'stationIds' | 'terminus' | 'paths' | 'oneWay'>>;

interface Position {
  lat: number;
  lon: number;
}

/** Vrai si les stations de `short` se retrouvent toutes dans `long`, dans le même ordre. */
function isSubsequence(short: string[], long: string[]): boolean {
  let found = 0;
  for (const id of long) if (id === short[found]) found++;
  return found === short.length;
}

/**
 * Les parcours complets : on écarte les trajets inclus dans un autre (services partiels,
 * stations sautées), puis ceux qui commencent ou finissent au milieu d'un autre.
 */
function fullSequences(sequences: string[][]): string[][] {
  const distinct = [...new Map(sequences.map((s) => [s.join(' '), s])).values()];
  const maximal = distinct.filter(
    (a) => a.length > 1 && !distinct.some((b) => b !== a && isSubsequence(a, b)),
  );
  const isInside = (id: string, sequence: string[]) => sequence.slice(1, -1).includes(id);
  return maximal.filter(
    (a) => !maximal.some((b) => isInside(a[0], b) || isInside(a[a.length - 1], b)),
  );
}

/** De deux bouts, celui d'où part le plan : l'ouest, ou le nord si la ligne est plutôt nord-sud. */
function comesFirst(a: Position, b: Position): boolean {
  const east = (b.lon - a.lon) * Math.cos((a.lat * Math.PI) / 180);
  const north = b.lat - a.lat;
  return Math.abs(east) >= Math.abs(north) ? east > 0 : north < 0;
}

/**
 * Réunit les deux sens d'un parcours, écrits dans le même sens. Entre deux stations
 * communes, celles propres à `a` viennent avant celles propres à `b` (boucles).
 */
function merge(a: string[], b: string[]): string[] {
  const merged: string[] = [];
  let next = 0;
  for (const id of a) {
    const index = b.indexOf(id);
    if (index >= next) {
      merged.push(...b.slice(next, index).filter((other) => !a.includes(other)));
      next = index + 1;
    }
    merged.push(id);
  }
  return [...merged, ...b.slice(next).filter((other) => !a.includes(other))];
}

/** Les tronçons de `sequence` que le sens retour ne dessert pas. */
function onlyOneWay(sequence: string[], back: string[]): string[][] {
  const runs: string[][] = [];
  let run: string[] = [];
  for (const id of sequence) {
    if (!back.includes(id)) run.push(id);
    else if (run.length > 0) {
      runs.push(run);
      run = [];
    }
  }
  return run.length > 0 ? [...runs, run] : runs;
}

export function orderLine(sequences: string[][], position: (id: string) => Position): LineOrder {
  const full = fullSequences(sequences);

  // Un parcours par paire de terminus, avec sa séquence dans chaque sens.
  const pairs = new Map<string, { ends: [string, string]; ways: string[][] }>();
  for (const sequence of full) {
    const ends: [string, string] = [sequence[0], sequence[sequence.length - 1]];
    const key = [...ends].sort().join(' ↔ ');
    const pair = pairs.get(key) ?? { ends, ways: [] };
    pair.ways.push(sequence);
    pairs.set(key, pair);
  }

  // Avec une fourche, les chemins partent du terminus commun à toutes les branches.
  const all = [...pairs.values()];
  const trunk =
    all.length > 1 ? all[0].ends.find((id) => all.every((p) => p.ends.includes(id))) : undefined;

  const routes = all.map(({ ends: [a, b], ways }) => {
    const startsAtA = trunk ? a === trunk : comesFirst(position(a), position(b));
    const [start, end] = startsAtA ? [a, b] : [b, a];
    const [there, ...otherThere] = ways.filter((way) => way[0] === start);
    const [back, ...otherBack] = ways.filter((way) => way[0] === end);
    if (!there || !back || otherThere.length > 0 || otherBack.length > 0) {
      throw new Error(
        `Entre ${start} et ${end}, il faut un seul parcours par sens :\n` +
          ways.map((way) => way.join(' > ')).join('\n'),
      );
    }
    return { start, end, there, back };
  });
  // Les branches se rangent d'ouest en est, comme les colonnes du plan de ligne.
  routes.sort((a, b) => position(a.end).lon - position(b.end).lon);

  return {
    stationIds: [...new Set(routes.flatMap((r) => merge(r.there, r.back.toReversed())))],
    terminus: [...new Set(routes.flatMap((r) => [r.start, r.end]))],
    paths: routes.map((r) => r.there),
    oneWay: routes.flatMap(({ start, end, there, back }) => [
      ...onlyOneWay(there, back).map((stationIds) => ({ stationIds, towards: end })),
      ...onlyOneWay(back, there).map((stationIds) => ({ stationIds, towards: start })),
    ]),
  };
}
