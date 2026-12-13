// Q3 · lignes-de-station (docs/jeux.md, Catalogue et Règle des correspondances) :
// plaque « Châtelet », puis « Quelles lignes s'arrêtent ici ? ».

import type { Line, Station } from '../network';
import { firstBuilt } from './pick';
import type { GenContext, Generator, Question } from './types';
import { NBSP, joinFr, linesPhrase, theLinesPhrase } from './wording';

/** Part des stations desservies par au moins deux lignes. */
const MULTI_SHARE = 0.8;

function build(ctx: GenContext, station: Station): Question | null {
  const { net } = ctx;
  const lines = net.linesOf(station.id);
  if (lines.length === 0) return null;
  const expected = new Set(lines.map((l) => l.id));

  // Lignes rejointes par un couloir : acceptées sans être exigées.
  const walks = station.walkLinks
    .map((id) => net.station(id))
    .filter((s) => s !== undefined)
    .map((s) => ({ station: s, lines: net.linesOf(s.id).filter((l) => !expected.has(l.id)) }))
    .filter((w) => w.lines.length > 0);
  const tolerated = [...new Set(walks.flatMap((w) => w.lines.map((l) => l.id)))];

  // Les stations qui mènent aux mêmes lignes sont citées ensemble.
  const byLines = new Map<string, { lines: Line[]; names: string[] }>();
  for (const w of walks) {
    const key = w.lines.map((l) => l.id).join('+');
    const group = byLines.get(key) ?? { lines: w.lines, names: [] };
    byLines.set(key, { ...group, names: [...group.names, `à ${w.station.name}`] });
  }

  const explain = () =>
    [
      `${station.name}${NBSP}: ${linesPhrase(lines)}.`,
      ...[...byLines.values()].map(
        (g) => `Par un couloir, tu rejoins aussi ${theLinesPhrase(g.lines)} ${joinFr(g.names)}.`,
      ),
    ].join(' ');

  return {
    key: `lignes-de-station:${station.id}`,
    type: 'lignes-de-station',
    subject: { kind: 'station', id: station.id },
    prompt: { text: `Quelles lignes s’arrêtent ici${NBSP}?`, plate: station.name },
    // Même grille en Choix et en Saisie : elle ne donne déjà aucun indice.
    input: { kind: 'pills', lineIds: net.lines.map((l) => l.id), select: 'any' },
    expected: [...expected],
    tolerated: tolerated.length > 0 ? tolerated : undefined,
    explain,
  };
}

export const lignesDeStation: Generator = (ctx) => {
  const { net, rng } = ctx;
  const stations = net.stations.filter(
    (s) =>
      (ctx.line === undefined || s.lineIds.includes(ctx.line)) &&
      !ctx.exclude.has(`lignes-de-station:${s.id}`),
  );
  const multi = stations.filter((s) => s.lineIds.length >= 2);
  const single = stations.filter((s) => s.lineIds.length < 2);
  const weight = (s: Station) => ctx.weights({ kind: 'station', id: s.id });
  const make = (s: Station) => build(ctx, s);
  // 80 % de correspondances, 20 % de stations à une seule ligne ; l'autre groupe sert de
  // repli quand le premier est épuisé.
  const groups = rng.next() < MULTI_SHARE ? [multi, single] : [single, multi];
  for (const group of groups) {
    const question = firstBuilt(rng, group, weight, make);
    if (question !== null) return question;
  }
  return null;
};
