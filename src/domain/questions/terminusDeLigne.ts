// Q1 · terminus-de-ligne (docs/jeux.md, Catalogue) : « Quels sont les terminus de la ligne 7 ? »

import type { Line } from '../network';
import { fillDecoys, firstBuilt, hasDuplicateNames } from './pick';
import type { GenContext, Generator, Question, Verdict } from './types';
import { NBSP, capitalize, joinFr, ofLine, shortLine, theLine } from './wording';

/** Nombre de propositions en mode Choix. */
const OPTIONS = 6;

/** Gare commune à tous les chemins (le tronc), si les chemins partent tous du même bout. */
function trunkEnd(line: Line): string | null {
  const start = line.paths[0]?.[0];
  return start !== undefined && line.paths.every((p) => p[0] === start) ? start : null;
}

/** Dernière station commune aux deux branches d'une ligne qui se sépare en deux. */
export function forkStation(line: Line): string | null {
  if (line.terminus.length !== 3 || line.paths.length !== 2 || trunkEnd(line) === null) {
    return null;
  }
  const [a, b] = line.paths;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i > 0 && i < a.length && i < b.length ? a[i - 1] : null;
}

/** Terminus dans l'ordre de l'explication : le bout du tronc d'abord, puis les branches. */
export function terminusInOrder(line: Line): string[] {
  const trunk = trunkEnd(line);
  if (trunk === null || !line.terminus.includes(trunk)) return [...line.terminus];
  return [trunk, ...line.terminus.filter((id) => id !== trunk)];
}

/** 2e et 3e stations en partant de chaque bout. */
function nearEnds(line: Line): string[] {
  return line.paths.flatMap((p) => [p[1], p[2], p[p.length - 2], p[p.length - 3]]).filter(Boolean);
}

function build(ctx: GenContext, line: Line): Question | null {
  const { net, rng, mode } = ctx;
  const name = (id: string) => net.station(id)?.name ?? id;
  const terminus = terminusInOrder(line);
  if (terminus.length < 2 || terminus.some((id) => !net.station(id))) return null;
  const isTerminus = new Set(terminus);

  const former = (line.formerTerminus ?? []).filter(
    (f) => net.station(f.stationId) && !isTerminus.has(f.stationId),
  );
  const formerYear = new Map(former.map((f) => [f.stationId, f.until]));
  const wasTerminus = (id: string) =>
    formerYear.has(id) ? `${name(id)} était le terminus jusqu’en ${formerYear.get(id)}.` : null;

  const fork = forkStation(line);
  const n = terminus.length;
  const hint =
    fork === null
      ? `${n} terminus à trouver.`
      : `${n} terminus à trouver${NBSP}: la ligne se sépare en deux après ${name(fork)}.`;

  let input: Question['input'];
  let shownFormer: string[];
  if (mode === 'choix') {
    // Il faut au moins un leurre, sinon toutes les propositions seraient justes.
    if (OPTIONS - n < 1) return null;
    const otherTerminus = net.lines
      .filter((l) => l.id !== line.id)
      .flatMap((l) => l.terminus)
      .filter((id) => net.station(id));
    const decoys = fillDecoys(
      rng,
      terminus,
      [
        former.map((f) => f.stationId),
        nearEnds(line).filter((id) => !isTerminus.has(id)),
        otherTerminus.filter((id) => !isTerminus.has(id)),
      ],
      OPTIONS - n,
    );
    if (decoys === null) return null;
    const ids = rng.shuffle([...terminus, ...decoys]);
    const stations = ids.map((id) => net.station(id)!);
    if (hasDuplicateNames(stations)) return null;
    input = {
      kind: 'options',
      options: stations.map((s) => ({ id: s.id, label: s.name })),
      select: { exactly: n },
    };
    shownFormer = decoys.filter((id) => formerYear.has(id));
  } else {
    input = { kind: 'text', slots: n, candidates: net.stations.map((s) => s.id) };
    shownFormer = [];
  }

  const explain = (v: Verdict) => {
    const [first, ...rest] = terminus.map(name);
    const notes = [...new Set([...shownFormer, ...v.extra])]
      .map(wasTerminus)
      .filter((x) => x !== null);
    return [`${capitalize(theLine(line))} va de ${first} à ${joinFr(rest)}.`, ...notes].join(' ');
  };

  const onLine = new Set(line.stationIds);
  return {
    key: `terminus-de-ligne:${line.id}`,
    type: 'terminus-de-ligne',
    subject: { kind: 'terminus', lineId: line.id },
    prompt: { text: `Quels sont les terminus ${ofLine(line)}${NBSP}?`, pill: line.id, hint },
    input,
    expected: terminus,
    explain,
    wrongNote: (id) =>
      wasTerminus(id) ??
      (onLine.has(id) && !isTerminus.has(id)
        ? `${name(id)} est bien sur ${shortLine(line)}, mais pas au bout.`
        : null),
  };
}

export const terminusDeLigne: Generator = (ctx) => {
  const lines = ctx.net.lines.filter(
    (l) =>
      (ctx.line === undefined || l.id === ctx.line) &&
      !ctx.exclude.has(`terminus-de-ligne:${l.id}`),
  );
  return firstBuilt(
    ctx.rng,
    lines,
    (l) => ctx.weights({ kind: 'terminus', lineId: l.id }),
    (l) => build(ctx, l),
  );
};
