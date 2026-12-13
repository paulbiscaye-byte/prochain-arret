// Q4 · station-entre-lignes (docs/jeux.md, Catalogue) :
// « Quelle station relie la ligne 4 et la ligne 12 ? »

import type { Line, Station } from '../network';
import type { ScopedNetwork } from '../scope';
import { fillDecoys, firstBuilt, hasDuplicateNames } from './pick';
import type { GenContext, Generator, Question, Verdict } from './types';
import { NBSP, joinFr, shortLine, theLine } from './wording';

/** Nombre de propositions en mode Choix. */
const OPTIONS = 4;

interface Candidate {
  key: string;
  /** Dans l'ordre de l'énoncé. */
  a: Line;
  b: Line;
  /** Toutes les stations qui relient A et B. */
  common: string[];
  /** La station tirée, seule bonne réponse parmi les propositions. */
  station: string;
}

const keyOf = (a: Line, b: Line) => `station-entre-lignes:${a.id}+${b.id}`;

/** Stations communes aux deux lignes (même zone de correspondance). */
export function commonStations(net: ScopedNetwork, a: Line, b: Line): string[] {
  return a.stationIds.filter((id) => net.station(id)?.lineIds.includes(b.id));
}

/**
 * La station est sur `line` et un couloir la relie à une station de `other` : elle « relie »
 * presque les deux lignes, donc ce serait un leurre douteux.
 */
function walksTo(net: ScopedNetwork, station: Station, other: Line): boolean {
  return station.walkLinks.some((id) => net.station(id)?.lineIds.includes(other.id));
}

function build(ctx: GenContext, c: Candidate): Question | null {
  const { net, rng, mode } = ctx;
  const name = (id: string) => net.station(id)?.name ?? id;
  const { a, b, common } = c;

  let input: Question['input'];
  let expected: string[];
  if (mode === 'choix') {
    // Stations d'une seule des deux lignes, sans couloir vers l'autre.
    const onlyOne = [...a.stationIds, ...b.stationIds]
      .map((id) => net.station(id))
      .filter((s) => s !== undefined)
      .filter((s) => s.lineIds.includes(a.id) !== s.lineIds.includes(b.id))
      .filter((s) => !walksTo(net, s, s.lineIds.includes(a.id) ? b : a));
    // De préférence des correspondances avec d'autres lignes.
    const decoys = fillDecoys(
      rng,
      [c.station],
      [onlyOne.filter((s) => s.lineIds.length >= 2), onlyOne].map((ss) => ss.map((s) => s.id)),
      OPTIONS - 1,
    );
    if (decoys === null) return null;
    const stations = rng.shuffle([c.station, ...decoys]).map((id) => net.station(id)!);
    if (hasDuplicateNames(stations)) return null;
    input = {
      kind: 'options',
      options: stations.map((s) => ({ id: s.id, label: s.name })),
      select: 'one',
    };
    expected = [c.station];
  } else {
    // En Saisie, toute station qui relie les deux lignes est juste : une seule à trouver.
    input = { kind: 'text', slots: 1, candidates: net.stations.map((s) => s.id) };
    expected = common;
  }

  const explain = (v: Verdict) => {
    const shown = v.found.find((id) => common.includes(id)) ?? expected[0];
    const others = common.filter((id) => id !== shown).map(name);
    const first = `${name(shown)} relie ${shortLine(a)} et ${shortLine(b)}.`;
    return others.length > 0 ? `${first} Elles se croisent aussi à ${joinFr(others)}.` : first;
  };

  return {
    key: c.key,
    type: 'station-entre-lignes',
    subject: { kind: 'station', id: c.station },
    prompt: { text: `Quelle station relie ${theLine(a)} et ${theLine(b)}${NBSP}?` },
    input,
    expected,
    explain,
  };
}

export const stationEntreLignes: Generator = (ctx) => {
  const { net } = ctx;
  const candidates: Candidate[] = [];
  net.lines.forEach((a, i) => {
    for (const b of net.lines.slice(i + 1)) {
      if (ctx.line !== undefined && a.id !== ctx.line && b.id !== ctx.line) continue;
      if (ctx.exclude.has(keyOf(a, b))) continue;
      // Focus ligne : la ligne choisie est toujours la première nommée (A). La clé, elle,
      // garde l'ordre du réseau.
      const key = keyOf(a, b);
      const [first, second] = b.id === ctx.line ? [b, a] : [a, b];
      const common = commonStations(net, first, second);
      for (const station of common) {
        candidates.push({ key, a: first, b: second, common, station });
      }
    }
  });
  return firstBuilt(
    ctx.rng,
    candidates,
    (c) => ctx.weights({ kind: 'station', id: c.station }),
    (c) => build(ctx, c),
  );
};
