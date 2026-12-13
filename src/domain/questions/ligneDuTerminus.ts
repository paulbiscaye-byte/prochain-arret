// Q2 · ligne-du-terminus (docs/jeux.md, Catalogue) : « Nation est le terminus de quelle ligne ? »

import type { Line, Station } from '../network';
import { fillDecoys, firstBuilt } from './pick';
import type { GenContext, Generator, Question } from './types';
import { NBSP, joinFr, ofLine, shortLine } from './wording';

/** Nombre de propositions en mode Choix. */
const OPTIONS = 4;

/** Terminus atteints depuis `stationId`, au bout des chemins qui en partent. */
export function otherEnds(line: Line, stationId: string): string[] {
  const ends = line.paths.flatMap((p) => {
    if (p[0] === stationId) return [p[p.length - 1]];
    if (p[p.length - 1] === stationId) return [p[0]];
    return [];
  });
  return [...new Set(ends)];
}

function build(ctx: GenContext, station: Station): Question | null {
  const { net, rng, mode } = ctx;
  const name = (id: string) => net.station(id)?.name ?? id;
  const expected = net.linesOf(station.id).filter((l) => l.terminus.includes(station.id));
  if (expected.length === 0) return null;
  const reaches = expected.map((l) => ({ line: l, ends: otherEnds(l, station.id).map(name) }));
  if (reaches.some((r) => r.ends.length === 0)) return null;
  const many = expected.length > 1;
  const expectedIds = expected.map((l) => l.id);

  let input: Question['input'];
  const select = many ? { exactly: expected.length } : ('one' as const);
  if (mode === 'choix') {
    // Il faut au moins un leurre, sinon toutes les propositions seraient justes.
    if (OPTIONS - expected.length < 1) return null;
    const isExpected = new Set(expectedIds);
    const passing = net.linesOf(station.id).filter((l) => !isExpected.has(l.id));
    // Lignes voisines : celles qui croisent une des lignes attendues.
    const expectedStops = new Set(expected.flatMap((l) => l.stationIds));
    const neighbours = net.lines.filter((l) => l.stationIds.some((id) => expectedStops.has(id)));
    const decoys = fillDecoys(
      rng,
      expectedIds,
      [passing, neighbours, net.lines].map((ls) => ls.map((l) => l.id)),
      OPTIONS - expected.length,
    );
    if (decoys === null) return null;
    input = {
      kind: 'options',
      options: rng
        .shuffle([...expectedIds, ...decoys])
        .map((id) => ({ id, label: net.line(id)!.label })),
      select,
    };
  } else {
    input = { kind: 'pills', lineIds: net.lines.map((l) => l.id), select };
  }

  const explain = () => {
    if (!many) {
      const [{ line, ends }] = reaches;
      return `${station.name} est le terminus ${ofLine(line)}, qui va jusqu’à ${joinFr(ends)}.`;
    }
    const parts = reaches.map(
      ({ line, ends }) => `${shortLine(line)}, qui va jusqu’à ${joinFr(ends)}`,
    );
    return `${station.name} est le terminus de ${expected.length} lignes${NBSP}: ${joinFr(parts)}.`;
  };

  return {
    key: `ligne-du-terminus:${station.id}`,
    type: 'ligne-du-terminus',
    subject: { kind: 'station', id: station.id },
    prompt: {
      text: many
        ? `${station.name} est le terminus de quelles lignes${NBSP}?`
        : `${station.name} est le terminus de quelle ligne${NBSP}?`,
      hint: many ? `${expected.length} lignes à trouver.` : undefined,
    },
    input,
    expected: expectedIds,
    explain,
  };
}

export const ligneDuTerminus: Generator = (ctx) => {
  const stations = ctx.net.stations.filter(
    (s) =>
      ctx.net.linesOf(s.id).some((l) => l.terminus.includes(s.id)) &&
      (ctx.line === undefined || ctx.net.line(ctx.line)?.terminus.includes(s.id)) &&
      !ctx.exclude.has(`ligne-du-terminus:${s.id}`),
  );
  return firstBuilt(
    ctx.rng,
    stations,
    (s) => ctx.weights({ kind: 'station', id: s.id }),
    (s) => build(ctx, s),
  );
};
