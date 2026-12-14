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
 * stations sautées), puis ceux qui commencent ou finissent au milieu d'un autre, sauf s'ils
 * sont seuls à desservir une station.
 */
function fullSequences(sequences: string[][]): string[][] {
  const distinct = [...new Map(sequences.map((s) => [s.join(' '), s])).values()];
  const maximal = distinct.filter(
    (a) => a.length > 1 && !distinct.some((b) => b !== a && isSubsequence(a, b)),
  );
  const isInside = (id: string, sequence: string[]) => sequence.slice(1, -1).includes(id);
  const full = maximal.filter(
    (a) => !maximal.some((b) => isInside(a[0], b) || isInside(a[a.length - 1], b)),
  );
  // Une branche du RER peut finir à une gare traversée par d'autres trains (RER C : la branche
  // par Ablon finit à Juvisy) : on reprend alors les plus longs trajets qui desservent une
  // station oubliée.
  const covered = new Set(full.flat());
  for (const sequence of maximal.toSorted((a, b) => b.length - a.length)) {
    if (full.includes(sequence) || sequence.every((id) => covered.has(id))) continue;
    full.push(sequence);
    for (const id of sequence) covered.add(id);
  }
  return full;
}

/** Distance en mètres, suffisante à l'échelle de la région. */
function meters(a: Position, b: Position): number {
  const degree = 111_320;
  const x = (b.lon - a.lon) * degree * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(x, (b.lat - a.lat) * degree);
}

/**
 * Remet dans un parcours les gares qu'un train direct ne dessert pas (RER) : deux arrêts
 * consécutifs d'un trajet sont un « saut » si un autre trajet dessert des gares entre les deux,
 * par un chemin à peine plus long (pas par une autre branche). Chaque saut est remplacé par
 * le plus court chemin fait de pas qui ne sont pas des sauts.
 */
function withSkippedStops(
  path: string[],
  sequences: string[][],
  position: (id: string) => Position,
): string[] {
  const key = (a: string, b: string) => (a < b ? `${a} ${b}` : `${b} ${a}`);
  const steps = new Set<string>();
  const skips = new Set<string>();
  for (const sequence of sequences) {
    for (let i = 1; i < sequence.length; i++) steps.add(key(sequence[i - 1], sequence[i]));
    for (let i = 0; i < sequence.length; i++) {
      let length = 0;
      for (let j = i + 2; j < sequence.length; j++) {
        length += meters(position(sequence[j - 1]), position(sequence[j]));
        if (j === i + 2) length += meters(position(sequence[i]), position(sequence[i + 1]));
        if (length <= 1.5 * meters(position(sequence[i]), position(sequence[j]))) {
          skips.add(key(sequence[i], sequence[j]));
        }
      }
    }
  }
  const next = new Map<string, string[]>();
  for (const step of steps) {
    if (skips.has(step)) continue;
    const [a, b] = step.split(' ');
    next.set(a, [...(next.get(a) ?? []), b]);
    next.set(b, [...(next.get(b) ?? []), a]);
  }

  /** Le plus court chemin de `from` à `to` sans saut (Dijkstra), bouts compris. */
  const shortest = (from: string, to: string): string[] | undefined => {
    const best = new Map([[from, 0]]);
    const previous = new Map<string, string>();
    const open = new Set([from]);
    while (open.size > 0) {
      const here = [...open].reduce((a, b) => (best.get(a)! <= best.get(b)! ? a : b));
      open.delete(here);
      if (here === to) break;
      for (const there of next.get(here) ?? []) {
        const length = best.get(here)! + meters(position(here), position(there));
        if (length < (best.get(there) ?? Infinity)) {
          best.set(there, length);
          previous.set(there, here);
          open.add(there);
        }
      }
    }
    if (!previous.has(to)) return undefined;
    const found = [to];
    while (found[0] !== from) found.unshift(previous.get(found[0])!);
    return found;
  };

  const full = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    const detour = skips.has(key(a, b)) ? shortest(a, b) : undefined;
    full.push(...(detour?.slice(1) ?? [b]));
  }
  return full;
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

/**
 * Avec un seul parcours par sens entre deux terminus (le métro), les deux sens se réunissent et
 * donnent les tronçons à sens unique. Sinon (RER), chaque parcours distinct devient un chemin.
 */
export function orderLine(
  sequences: string[][],
  position: (id: string) => Position,
  { express = false }: { express?: boolean } = {},
): LineOrder {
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

  const candidates = all.flatMap(({ ends: [a, b], ways }) => {
    const startsAtA = trunk ? a === trunk : comesFirst(position(a), position(b));
    const [start, end] = startsAtA ? [a, b] : [b, a];
    const there = ways.filter((way) => way[0] === start);
    const back = ways.filter((way) => way[0] === end);
    if (!express) {
      // Métro et tram : un seul parcours par sens, sinon les données ont un problème.
      if (there.length !== 1 || back.length !== 1) {
        throw new Error(
          `Entre ${start} et ${end}, il faut un seul parcours par sens :\n` +
            ways.map((way) => way.join(' > ')).join('\n'),
        );
      }
      return [{ start, end, there: there[0], back: back[0] }];
    }
    // RER : plusieurs parcours entre deux terminus, un seul sens, trains directs. Chaque
    // parcours devient un chemin, écrit dans le sens de référence, sans tronçon à sens unique.
    const reversed = back.map((way) => way.toReversed());
    const written = [...there, ...reversed].map((way) =>
      express ? withSkippedStops(way, sequences, position) : way,
    );
    const distinct = [...new Map(written.map((way) => [way.join(' '), way])).values()];
    return distinct
      .filter((way) => !distinct.some((other) => other !== way && isSubsequence(way, other)))
      .map((way) => ({ start, end, there: way, back: way.toReversed() }));
  });
  // Une fois les gares sautées remises, un trajet plus court qu'un autre sur les mêmes rails
  // (un omnibus qui s'arrête avant le bout) n'est plus un chemin à part.
  const covers = (long: string[], short: string[]) =>
    long.length > short.length &&
    (isSubsequence(short, long) || isSubsequence(short.toReversed(), long));
  const routes = express
    ? candidates.filter((r) => !candidates.some((other) => covers(other.there, r.there)))
    : candidates;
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
