// Q7 · plus-grosse-correspondance (docs/jeux.md, Catalogue) :
// « Sur la ligne 7, quelle station a le plus de correspondances ? »

import type { Line, Station } from '../network';
import type { ScopedNetwork } from '../scope';
import { fillDecoys, firstBuilt, hasDuplicateNames } from './pick';
import type { GenContext, Generator, Question } from './types';
import { NBSP, joinFr, linesPhrase, theLine } from './wording';

/** Nombre de propositions en mode Choix. */
const OPTIONS = 4;

const keyOf = (line: Line) => `plus-grosse-correspondance:${line.id}`;

/**
 * La station de la ligne où s'arrêtent le plus de lignes du périmètre (couloirs exclus),
 * seulement si ce maximum est unique.
 */
export function biggestHub(net: ScopedNetwork, line: Line): Station | null {
  const stations = net.stationsOf(line.id);
  const count = (s: Station) => net.linesOf(s.id).length;
  const max = Math.max(0, ...stations.map(count));
  const top = stations.filter((s) => count(s) === max);
  return max >= 2 && top.length === 1 ? top[0] : null;
}

function build(ctx: GenContext, line: Line): Question | null {
  const { net, rng, mode } = ctx;
  const hub = biggestHub(net, line);
  if (hub === null) return null;
  const lines = net.linesOf(hub.id);

  let input: Question['input'];
  if (mode === 'choix') {
    const others = net.stationsOf(line.id).filter((s) => s.id !== hub.id);
    // De préférence d'autres correspondances : c'est là qu'on hésite.
    const decoys = fillDecoys(
      rng,
      [hub.id],
      [others.filter((s) => s.lineIds.length >= 2), others].map((ss) => ss.map((s) => s.id)),
      OPTIONS - 1,
    );
    if (decoys === null) return null;
    const stations = rng.shuffle([hub.id, ...decoys]).map((id) => net.station(id)!);
    if (hasDuplicateNames(stations)) return null;
    input = {
      kind: 'options',
      options: stations.map((s) => ({ id: s.id, label: s.name })),
      select: 'one',
    };
  } else {
    input = { kind: 'text', slots: 1, candidates: net.stations.map((s) => s.id) };
  }

  // « 1, 4, 7, 11 et 14 » pour le métro seul ; « lignes 1 et 4 et RER A » sinon.
  const list = lines.every((l) => l.mode === 'metro')
    ? joinFr(lines.map((l) => l.label))
    : linesPhrase(lines);
  return {
    key: keyOf(line),
    type: 'plus-grosse-correspondance',
    subject: { kind: 'station', id: hub.id },
    prompt: {
      text: `Sur ${theLine(line)}, quelle station a le plus de correspondances${NBSP}?`,
      pill: line.id,
    },
    input,
    expected: [hub.id],
    explain: () => `${hub.name}, avec ${lines.length}${NBSP}lignes${NBSP}: ${list}.`,
  };
}

export const plusGrosseCorrespondance: Generator = (ctx) => {
  const lines = ctx.net.lines.filter(
    (l) => (ctx.line === undefined || l.id === ctx.line) && !ctx.exclude.has(keyOf(l)),
  );
  return firstBuilt(
    ctx.rng,
    lines,
    (l) => {
      const hub = biggestHub(ctx.net, l);
      return hub === null ? 0 : ctx.weights({ kind: 'station', id: hub.id });
    },
    (l) => build(ctx, l),
  );
};
