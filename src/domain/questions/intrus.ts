// Q6 · intrus (docs/jeux.md, Catalogue) : « Laquelle de ces stations n’est pas sur la ligne 7 ? »
// Mode Choix seulement : en Saisie, la session prend un autre type du jeu.

import { distanceMeters } from '../geo';
import type { Line, Station } from '../network';
import type { ScopedNetwork } from '../scope';
import { firstBuilt, hasDuplicateNames } from './pick';
import type { GenContext, Generator, Question } from './types';
import { NBSP, shortLine, theLine, theLinesPhrase } from './wording';

/** Nombre de stations de la ligne parmi les propositions. */
const ON_LINE = 3;
/** Un intrus est à moins de cette distance d'une station de la ligne. */
export const NEAR_METERS = 800;

interface Candidate {
  line: Line;
  intrus: Station;
}

const keyOf = (c: Candidate) => `intrus:${c.line.id}:${c.intrus.id}`;

/**
 * Intrus possibles d'une ligne : des stations proches d'une de ses stations, mais qui n'y
 * sont pas. On écarte celles reliées à la ligne par un couloir : elles seraient douteuses.
 */
export function intrusOf(net: ScopedNetwork, line: Line): Station[] {
  // Calcul coûteux (distances entre toutes les stations) : gardé pour chaque réseau.
  let byLine = cache.get(net);
  if (!byLine) cache.set(net, (byLine = new Map()));
  let found = byLine.get(line.id);
  if (!found) byLine.set(line.id, (found = computeIntrus(net, line)));
  return found;
}

const cache = new WeakMap<ScopedNetwork, Map<string, Station[]>>();

function computeIntrus(net: ScopedNetwork, line: Line): Station[] {
  const own = net.stationsOf(line.id);
  const onLine = new Set(own.map((s) => s.id));
  return net.stations.filter(
    (s) =>
      !onLine.has(s.id) &&
      !s.walkLinks.some((id) => onLine.has(id)) &&
      own.some((o) => distanceMeters(o, s) < NEAR_METERS),
  );
}

function build(ctx: GenContext, c: Candidate): Question | null {
  const { net, rng } = ctx;
  const { line, intrus } = c;
  const others = net.linesOf(intrus.id);
  const own = net.stationsOf(line.id).filter((s) => s.name !== intrus.name);
  if (others.length === 0 || own.length < ON_LINE) return null;
  // De préférence des stations de la ligne proches de l'intrus : c'est là qu'on hésite.
  const byDistance = [...own].sort((x, y) => distanceMeters(x, intrus) - distanceMeters(y, intrus));
  const pool = byDistance.slice(0, ON_LINE + 3);
  const picked = rng.shuffle(pool).slice(0, ON_LINE);
  const stations = rng.shuffle([intrus, ...picked]);
  if (hasDuplicateNames(stations)) return null;

  return {
    key: keyOf(c),
    type: 'intrus',
    subject: { kind: 'station', id: intrus.id },
    prompt: {
      text: `Laquelle de ces stations n’est pas sur ${theLine(line)}${NBSP}?`,
      pill: line.id,
    },
    input: {
      kind: 'options',
      options: stations.map((s) => ({ id: s.id, label: s.name })),
      select: 'one',
    },
    expected: [intrus.id],
    explain: () => `${intrus.name} est sur ${theLinesPhrase(others)}, pas sur ${shortLine(line)}.`,
  };
}

export const intrus: Generator = (ctx) => {
  if (ctx.mode !== 'choix') return null;
  const candidates = ctx.net.lines
    .filter((l) => ctx.line === undefined || l.id === ctx.line)
    .flatMap((line) => intrusOf(ctx.net, line).map((s) => ({ line, intrus: s })))
    .filter((c) => !ctx.exclude.has(keyOf(c)));
  return firstBuilt(
    ctx.rng,
    candidates,
    (c) => ctx.weights({ kind: 'station', id: c.intrus.id }),
    (c) => build(ctx, c),
  );
};
