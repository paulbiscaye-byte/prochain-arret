// Q5 · station-suivante (docs/jeux.md, Catalogue) :
// « Ligne 7, direction Mairie d’Ivry : après Maison Blanche, quelle est la station suivante ? »

import { distanceMeters } from '../geo';
import type { Line } from '../network';
import { fillDecoys, firstBuilt, hasDuplicateNames } from './pick';
import type { GenContext, Generator, Question } from './types';
import { NBSP, lineName } from './wording';

/** Nombre de propositions en mode Choix. */
const OPTIONS = 4;

/** Un pas de la ligne dans un sens : A, puis B (la réponse), puis C. */
export interface Step {
  line: Line;
  /** Le terminus qui donne le sens. */
  towards: string;
  a: string;
  b: string;
  c: string;
  /** Stations juste avant A dans ce sens (plusieurs après une fourche). */
  before: string[];
  /** Stations du chemin suivi, dans ce sens. */
  path: string[];
}

/** Identifie un pas pendant le calcul : la ligne, A et le sens. */
const stepKey = (s: { line: Line; a: string; towards: string }) =>
  `${s.line.id}:${s.a}>${s.towards}`;

/**
 * Clé de la question : la ligne, A et B, sans le terminus. Sur une fourche, « après Crimée »
 * vers Villejuif et vers Mairie d'Ivry est la même question : elle n'est posée qu'une fois.
 */
const keyOf = (s: { line: Line; a: string; b: string }) =>
  `station-suivante:${s.line.id}:${s.a}>${s.b}`;

/**
 * Tous les pas sûrs d'une ligne. On suit chaque chemin dans les deux sens ; le sens est donné
 * par le terminus d'arrivée, ce qui lève l'ambiguïté d'une fourche. On écarte :
 * - la dernière station avant le terminus (B serait le terminus) ;
 * - les tronçons à sens unique : A, B et C ne doivent pas y être, car le chemin ne décrit
 *   qu'un des deux sens d'une boucle (la station d'avant, qui ne sert que de leurre, est
 *   seulement retirée) ;
 * - les pas où deux chemins vers le même terminus ne disent pas la même chose.
 */
export function stepsOf(line: Line): Step[] {
  const oneWay = new Set((line.oneWay ?? []).flatMap((o) => o.stationIds));
  const byKey = new Map<string, Step | null>();
  for (const path of line.paths) {
    for (const seq of [path, [...path].reverse()]) {
      const towards = seq[seq.length - 1];
      for (let i = 0; i + 2 < seq.length; i++) {
        const [a, b, c] = [seq[i], seq[i + 1], seq[i + 2]];
        const before = i > 0 && !oneWay.has(seq[i - 1]) ? [seq[i - 1]] : [];
        const key = stepKey({ line, a, towards });
        if ([a, b, c].some((id) => oneWay.has(id))) {
          byKey.set(key, null);
          continue;
        }
        if (!byKey.has(key)) {
          byKey.set(key, { line, towards, a, b, c, before, path: seq });
          continue;
        }
        const seen = byKey.get(key);
        if (seen === null || seen === undefined) continue;
        if (seen.b !== b || seen.c !== c) byKey.set(key, null);
        else if (!seen.before.includes(before[0] ?? '')) {
          byKey.set(key, { ...seen, before: [...seen.before, ...before] });
        }
      }
    }
  }
  return [...byKey.values()].filter((s): s is Step => s !== null);
}

function build(ctx: GenContext, step: Step): Question | null {
  const { net, rng, mode } = ctx;
  const { line, towards, a, b, c, path } = step;
  if (![towards, a, b, c].every((id) => net.station(id))) return null;
  const name = (id: string) => net.station(id)!.name;

  let input: Question['input'];
  if (mode === 'choix') {
    const i = path.indexOf(a);
    const onPath = new Set(path);
    const otherBranch = line.stationIds.filter((id) => !onPath.has(id));
    // Stations voisines sur le même chemin, de la plus proche à la plus lointaine.
    const near = path
      .map((id, j) => ({ id, d: Math.abs(j - i) }))
      .filter((x) => x.d >= 2)
      .sort((x, y) => x.d - y.d)
      .map((x) => x.id);
    // En dernier recours (la 3bis n'a que 4 stations) : les stations les plus proches de A.
    const around = [...net.stations]
      .sort((x, y) => distanceMeters(x, net.station(a)!) - distanceMeters(y, net.station(a)!))
      .slice(0, 8)
      .map((s) => s.id);
    const decoys = fillDecoys(
      rng,
      [a, b],
      // Une seule station d'avant (il y en a deux après une fourche), pour laisser la place
      // à la station à deux arrêts et à une station d'une autre branche.
      [
        step.before.length > 0 ? [rng.pick(step.before)] : [],
        [c],
        otherBranch,
        near.slice(0, 4),
        line.stationIds,
        around,
      ],
      OPTIONS - 1,
    );
    if (decoys === null) return null;
    const stations = rng.shuffle([b, ...decoys]).map((id) => net.station(id));
    if (stations.some((s) => s === undefined)) return null;
    const known = stations.filter((s) => s !== undefined);
    if (hasDuplicateNames(known)) return null;
    input = {
      kind: 'options',
      options: known.map((s) => ({ id: s.id, label: s.name })),
      select: 'one',
    };
  } else {
    input = { kind: 'text', slots: 1, candidates: net.stations.map((s) => s.id) };
  }

  return {
    key: keyOf(step),
    type: 'station-suivante',
    subject: { kind: 'station', id: b },
    prompt: {
      text: `${lineName(line)}, direction ${name(towards)}${NBSP}: après ${name(a)}, quelle est la station suivante${NBSP}?`,
      pill: line.id,
    },
    input,
    expected: [b],
    explain: () => `Direction ${name(towards)}${NBSP}: ${name(a)} → ${name(b)} → ${name(c)}.`,
  };
}

export const stationSuivante: Generator = (ctx) => {
  const steps = ctx.net.lines
    .filter((l) => ctx.line === undefined || l.id === ctx.line)
    .flatMap(stepsOf)
    .filter((s) => !ctx.exclude.has(keyOf(s)));
  return firstBuilt(
    ctx.rng,
    steps,
    (s) => ctx.weights({ kind: 'station', id: s.b }),
    (s) => build(ctx, s),
  );
};
