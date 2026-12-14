// Tests de propriétés des générateurs (docs/architecture.md, Contrats du moteur de questions) :
// 1 000 tirages par type et par mode, sur tout le réseau.

import { describe, expect, it } from 'vitest';
import type { Network } from '../network';
import { createRng } from '../rng';
import { scopeNetwork, type ScopedNetwork } from '../scope';
import { realNetwork } from '../testing/realNetwork';
import { distanceMeters } from '../geo';
import { NEAR_METERS } from './intrus';
import { generators, questionTypes, typeModes } from './registry';
import { stepsOf } from './stationSuivante';
import type { AnswerMode, GenContext, Question, QuestionTypeId, Subject, Verdict } from './types';

const RUNS = 1000;
const base = scopeNetwork(realNetwork, 'base');

/**
 * Le vrai métro plus trois RER inventés qui passent à Châtelet – Les Halles, reliée à Châtelet
 * par un couloir. Le vrai RER (T5.1) sera essayé avec l'interface étendue, en T5.2.
 */
function withRer(): Network {
  const metro = realNetwork.lines.filter((line) => line.mode === 'metro');
  const metroIds = new Set(metro.map((line) => line.id));
  const metroStations = realNetwork.stations
    .map((s) => ({
      ...s,
      lineIds: s.lineIds.filter((id) => metroIds.has(id)),
    }))
    .filter((s) => s.lineIds.length > 0);
  const metroStationIds = new Set(metroStations.map((s) => s.id));
  const hub = 'chatelet-les-halles';
  const rer = ['A', 'B', 'D'].map((label) => {
    const ends = [`rer-${label}-ouest`, `rer-${label}-est`];
    return {
      id: `R${label}`,
      mode: 'rer' as const,
      scope: 'etendu' as const,
      label,
      color: '#123456',
      textColor: '#ffffff',
      idfmId: `rer-${label}`,
      stationIds: [ends[0], hub, ends[1]],
      terminus: ends,
      paths: [[ends[0], hub, ends[1]]],
    };
  });
  const fake = (id: string, name: string, lineIds: string[], walkLinks: string[] = []) => ({
    id,
    name,
    aliases: [],
    lineIds,
    walkLinks,
    lat: 48.86,
    lon: 2.35,
    zdc: 0,
  });
  return {
    ...realNetwork,
    lines: [...metro, ...rer],
    stations: [
      ...metroStations
        .map((s) => ({ ...s, walkLinks: s.walkLinks.filter((id) => metroStationIds.has(id)) }))
        .map((s) => (s.id === 'chatelet' ? { ...s, walkLinks: [...s.walkLinks, hub] } : s)),
      fake(hub, 'Châtelet – Les Halles', ['RA', 'RB', 'RD'], ['chatelet']),
      ...rer.flatMap((l) => [
        fake(l.terminus[0], `Ouest ${l.label}`, [l.id]),
        fake(l.terminus[1], `Est ${l.label}`, [l.id]),
      ]),
    ],
  };
}
const extended = scopeNetwork(withRer(), 'etendu');

function ctx(
  net: ScopedNetwork,
  seed: number,
  mode: AnswerMode,
  extra: Partial<GenContext> = {},
): GenContext {
  return { net, rng: createRng(seed), mode, weights: () => 1, exclude: new Set(), ...extra };
}

const verdictAllRight = (q: Question): Verdict => ({
  outcome: 'juste',
  // En Saisie, seules `slots` réponses sont à trouver (Q4 : une parmi les stations communes).
  found: q.input.kind === 'text' ? q.expected.slice(0, q.input.slots) : q.expected,
  missed: [],
  extra: [],
});

const verdictAllWrong = (q: Question): Verdict => {
  const wrong =
    q.input.kind === 'options'
      ? q.input.options.map((o) => o.id).filter((id) => !q.expected.includes(id))
      : [];
  return { outcome: 'faux', found: [], missed: q.expected, extra: wrong };
};

/** Le texte cite-t-il cette station (son nom) ou cette ligne (son numéro, en mot entier) ? */
function mentions(net: ScopedNetwork, text: string, id: string): boolean {
  // Fourchette de Q8 (« 20-24 ») : l'explication donne le nombre exact.
  const range = /^(\d+)-(\d+)$/.exec(id);
  if (range) {
    const n = Number(/(\d+)\u00a0stations/.exec(text)?.[1]);
    return n >= Number(range[1]) && n <= Number(range[2]);
  }
  const station = net.station(id);
  if (station) return text.includes(station.name);
  const label = net.line(id)!.label;
  return new RegExp(`(^|[^\\p{L}\\p{N}])${label}($|[^\\p{L}\\p{N}])`, 'u').test(text);
}

function expectCleanText(text: string | undefined) {
  if (text === undefined) return;
  expect(text).not.toMatch(/undefined|null|NaN|\[object/);
  expect(text).not.toMatch(/[ \u00a0]{2}/);
  expect(text).not.toMatch(/^\s|\s$/);
  // Espace insécable avant « ? : ! ; » (docs/design.md, Rédaction).
  expect(text).not.toMatch(/[^\u00a0][?:!;]/);
  // Apostrophe typographique, tiret de nom composé, pas de guillemets droits.
  expect(text).not.toContain("'");
  expect(text).not.toContain('"');
  expect(text).not.toContain(' - ');
}

/** Toutes les réponses vraies pour cette question, d'après network.json. */
function allTrue(net: ScopedNetwork, q: Question): string[] {
  const ids =
    q.type === 'ligne-du-terminus' || q.type === 'lignes-de-station'
      ? net.lines.map((l) => l.id)
      : net.stations.map((s) => s.id);
  return ids.filter((id) => isTrue(net, q, id));
}

/** Lignes rejointes par un couloir depuis la station, hors lignes de la station. */
function walkLines(net: ScopedNetwork, stationId: string): string[] {
  const station = net.station(stationId)!;
  const lines = station.walkLinks.flatMap((id) => net.station(id)!.lineIds);
  return [...new Set(lines)].filter((id) => !station.lineIds.includes(id));
}

/** Vérifie dans le réseau qu'une réponse est vraie pour cette question. */
function isTrue(net: ScopedNetwork, q: Question, id: string): boolean {
  const [, rest, more] = q.key.split(':');
  switch (q.type) {
    case 'terminus-de-ligne':
      return net.line(rest)!.terminus.includes(id);
    case 'ligne-du-terminus':
      return net.line(id)?.terminus.includes(rest) ?? false;
    case 'lignes-de-station':
      return net.station(rest)!.lineIds.includes(id);
    case 'station-entre-lignes': {
      const [a, b] = rest.split('+');
      const lines = net.station(id)?.lineIds ?? [];
      return lines.includes(a) && lines.includes(b);
    }
    case 'station-suivante': {
      // Dans un sens de chaque chemin qui finit au terminus de l'énoncé, la station juste
      // après A.
      const [a] = more.split('>');
      const towards = net
        .line(rest)!
        .terminus.find((t) => q.prompt.text.includes(`direction ${net.station(t)!.name}`))!;
      return net.line(rest)!.paths.some((p) =>
        [p, [...p].reverse()].some((seq) => {
          const i = seq.indexOf(a);
          return seq[seq.length - 1] === towards && i >= 0 && seq[i + 1] === id;
        }),
      );
    }
    case 'intrus':
      return !(net.station(id)?.lineIds.includes(rest) ?? true);
    case 'plus-grosse-correspondance': {
      const count = (s: string) => net.station(s)!.lineIds.length;
      const own = net.line(rest)!.stationIds;
      return own.includes(id) && own.every((s) => count(s) <= count(id));
    }
    case 'nombre-de-stations': {
      const [low, high] = id.split('-').map(Number);
      const n = net.line(rest)!.stationIds.length;
      return n >= low && n <= high;
    }
  }
}

function checkQuestion(net: ScopedNetwork, q: Question, type: QuestionTypeId, mode: AnswerMode) {
  expect(q.type).toBe(type);
  expect(q.key.startsWith(`${type}:`)).toBe(true);
  expect(q.expected.length).toBeGreaterThan(0);
  expect(new Set(q.expected).size).toBe(q.expected.length);

  // Chaque réponse attendue est vraie dans network.json.
  for (const id of q.expected) expect(isTrue(net, q, id), `${q.key} attend ${id}`).toBe(true);
  for (const id of q.tolerated ?? []) {
    expect(q.expected).not.toContain(id);
    expect(isTrue(net, q, id)).toBe(false);
  }
  // Et toutes les réponses vraies sont attendues (en Choix de Q4, une seule figure parmi les
  // options ; pour l'intrus, toute station hors de la ligne est « vraie » ; Q8 n'a qu'une
  // fourchette juste par construction).
  if (
    !(q.type === 'station-entre-lignes' && mode === 'choix') &&
    q.type !== 'intrus' &&
    q.type !== 'nombre-de-stations'
  ) {
    expect([...q.expected].sort(), `${q.key} oublie une réponse`).toEqual(allTrue(net, q).sort());
  }
  if (q.type === 'lignes-de-station') {
    expect([...(q.tolerated ?? [])].sort()).toEqual(walkLines(net, q.key.split(':')[1]).sort());
  }

  const { input } = q;
  if (input.kind === 'options') {
    expect(mode).toBe('choix');
    const ids = input.options.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(input.options.map((o) => o.label)).size).toBe(ids.length);
    for (const id of q.expected) expect(ids).toContain(id);
    // Aucun leurre n'est vrai.
    for (const id of ids.filter((x) => !q.expected.includes(x))) {
      expect(isTrue(net, q, id), `${q.key} : leurre ${id} vrai`).toBe(false);
    }
    const wanted = input.select === 'one' ? 1 : input.select.exactly;
    expect(wanted).toBe(q.expected.length);
    // 6 propositions pour Q1, 4 pour Q2 et Q4 (docs/jeux.md).
    expect(ids).toHaveLength(q.type === 'terminus-de-ligne' ? 6 : 4);
    expect(ids.length).toBeGreaterThan(q.expected.length);
  } else if (input.kind === 'pills') {
    expect(input.lineIds).toEqual(net.lines.map((l) => l.id));
    // Aucune pastille non attendue et non tolérée n'est vraie.
    for (const id of input.lineIds.filter(
      (x) => !q.expected.includes(x) && !(q.tolerated ?? []).includes(x),
    )) {
      expect(isTrue(net, q, id), `${q.key} : pastille ${id} vraie`).toBe(false);
    }
    if (input.select !== 'any') {
      expect(input.select === 'one' ? 1 : input.select.exactly).toBe(q.expected.length);
    }
  } else {
    expect(mode).toBe('saisie');
    expect(input.slots).toBeGreaterThan(0);
    expect(input.slots).toBeLessThanOrEqual(q.expected.length);
    expect(input.candidates).toHaveLength(net.stations.length);
    for (const s of net.stations) {
      const note = q.wrongNote?.(s.id) ?? null;
      if (note !== null) expectCleanText(note);
    }
  }

  for (const text of [q.prompt.text, q.prompt.hint, q.prompt.plate]) expectCleanText(text);
  for (const verdict of [verdictAllRight(q), verdictAllWrong(q)]) {
    const explanation = q.explain(verdict);
    expectCleanText(explanation);
    // L'explication donne toute la réponse.
    for (const id of q.expected) {
      expect(mentions(net, explanation, id), `${q.key} : ${id} absent de « ${explanation} »`).toBe(
        true,
      );
    }
  }
}

describe.each(questionTypes)('%s : tests de propriétés', (type) => {
  const generate = generators[type];
  for (const [scopeName, net] of [
    ['Métro', base],
    ['+ RER et tram', extended],
  ] as const) {
    for (const mode of ['choix', 'saisie'] as const) {
      it(`${RUNS} tirages, ${scopeName}, ${mode}`, () => {
        for (let seed = 1; seed <= RUNS; seed++) {
          const q = generate(ctx(net, seed, mode));
          // L'intrus et les fourchettes n'existent qu'en Choix.
          if (!typeModes(type).includes(mode)) {
            expect(q).toBeNull();
            continue;
          }
          expect(q, `graine ${seed}`).not.toBeNull();
          checkQuestion(net, q!, type, mode);
        }
      });
    }
  }

  it('respecte la ligne imposée', () => {
    for (const mode of typeModes(type)) {
      for (const line of base.lines) {
        for (let seed = 1; seed <= 20; seed++) {
          const q = generate(ctx(base, seed, mode, { line: line.id }));
          // Q7 seulement si le maximum est unique, Q8 seulement à partir de 5 stations.
          if (
            q === null &&
            (type === 'plus-grosse-correspondance' || type === 'nombre-de-stations')
          ) {
            continue;
          }
          expect(q, `${line.id}, graine ${seed}`).not.toBeNull();
          const [, rest] = q!.key.split(':');
          const touches =
            type === 'terminus-de-ligne' ||
            type === 'station-suivante' ||
            type === 'intrus' ||
            type === 'plus-grosse-correspondance' ||
            type === 'nombre-de-stations'
              ? rest === line.id
              : type === 'station-entre-lignes'
                ? rest.split('+').includes(line.id)
                : type === 'ligne-du-terminus'
                  ? line.terminus.includes(rest)
                  : base.station(rest)!.lineIds.includes(line.id);
          expect(touches, q!.key).toBe(true);
        }
      }
    }
  });

  it('chaque sujet du réseau donne une question sûre', () => {
    // Un poids à 1 pour ce seul sujet : parcours exhaustif, pas seulement aléatoire.
    for (const mode of ['choix', 'saisie'] as const) {
      const subjects: Subject[] = [
        ...base.lines.map((l) => ({ kind: 'terminus' as const, lineId: l.id })),
        ...base.lines.map((l) => ({ kind: 'line' as const, lineId: l.id })),
        ...base.stations.map((s) => ({ kind: 'station' as const, id: s.id })),
      ];
      for (const subject of subjects) {
        const same = (x: Subject) => JSON.stringify(x) === JSON.stringify(subject);
        const q = generate(ctx(base, 1, mode, { weights: (x) => (same(x) ? 1 : 0) }));
        if (q === null) continue; // sujet d'un autre type de question
        expect(same(q.subject)).toBe(true);
        checkQuestion(base, q, type, mode);
      }
    }
  });

  it('écarte un sujet de poids nul parmi d’autres', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const q = generate(
        ctx(base, seed, 'choix', {
          weights: (x) => (x.kind === 'station' && x.id === 'chatelet' ? 0 : 1),
        }),
      )!;
      expect(q.subject).not.toEqual({ kind: 'station', id: 'chatelet' });
    }
  });

  it('ne repose jamais une question déjà posée, puis rend null une fois tout épuisé', () => {
    const exclude = new Set<string>();
    const mode = typeModes(type).includes('saisie') ? 'saisie' : 'choix';
    for (let i = 0; i < 5000; i++) {
      const q = generate(ctx(base, i, mode, { exclude }));
      if (q === null) return;
      expect(exclude.has(q.key)).toBe(false);
      exclude.add(q.key);
    }
    throw new Error('jamais épuisé');
  });

  it('ne tire jamais un sujet de poids nul', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const q = generate(ctx(base, seed, 'choix', { weights: () => 0 }));
      expect(q).toBeNull();
    }
  });
});

describe('terminus-de-ligne', () => {
  const q1 = (line: string, mode: AnswerMode = 'choix', seed = 1) =>
    generators['terminus-de-ligne'](ctx(base, seed, mode, { line }))!;

  it('annonce la fourche de la 7 et ses 3 terminus', () => {
    const q = q1('M7');
    expect(q.prompt.text).toBe('Quels sont les terminus de la ligne 7\u00a0?');
    expect(q.prompt.hint).toBe(
      '3 terminus à trouver\u00a0: la ligne se sépare en deux après Maison Blanche.',
    );
    expect(q.input).toMatchObject({ kind: 'options', select: { exactly: 3 } });
    expect(q.explain(verdictAllRight(q))).toMatch(
      /^La ligne 7 va de La Courneuve – 8 Mai 1945 à (Villejuif – Louis Aragon et Mairie d’Ivry|Mairie d’Ivry et Villejuif – Louis Aragon)\./,
    );
  });

  it('propose d’abord les anciens terminus comme leurres, et les explique', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const q = q1('M14', 'choix', seed);
      const ids = q.input.kind === 'options' ? q.input.options.map((o) => o.id) : [];
      expect(ids).toEqual(
        expect.arrayContaining(['saint-lazare', 'mairie-de-saint-ouen', 'olympiades']),
      );
      expect(q.explain(verdictAllRight(q))).toContain(
        'Saint-Lazare était le terminus jusqu’en 2020.',
      );
    }
  });

  it('la 3bis, qui n’a que 4 stations, trouve assez de leurres', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const q = q1('M3bis', 'choix', seed);
      expect(q.input.kind === 'options' && q.input.options).toHaveLength(6);
    }
  });

  it('en Saisie : une case par terminus et un message pour les fausses stations', () => {
    const q = q1('M7', 'saisie');
    expect(q.input).toMatchObject({ kind: 'text', slots: 3 });
    expect(q.wrongNote!('porte-de-la-villette')).toBe(
      'Porte de la Villette est bien sur la 7, mais pas au bout.',
    );
    expect(q.wrongNote!('fort-d-aubervilliers')).toBe(
      'Fort d’Aubervilliers était le terminus jusqu’en 1987.',
    );
    expect(q.wrongNote!('nation')).toBeNull();
    const typedFormer: Verdict = {
      outcome: 'presque',
      found: q.expected.slice(1),
      missed: q.expected.slice(0, 1),
      extra: ['fort-d-aubervilliers'],
    };
    expect(q.explain(typedFormer)).toContain('Fort d’Aubervilliers était le terminus');
    expect(q.explain(verdictAllRight(q))).not.toContain('était le terminus');
  });
});

describe('ligne-du-terminus', () => {
  it('Nation, terminus de la 2 et de la 6, demande les deux lignes', () => {
    const q = generators['ligne-du-terminus'](
      ctx(base, 3, 'choix', {
        weights: (s) => (s.kind === 'station' && s.id === 'nation' ? 1 : 0),
      }),
    )!;
    expect(q.prompt.text).toBe('Nation est le terminus de quelles lignes\u00a0?');
    expect(q.expected.sort()).toEqual(['M2', 'M6']);
    expect(q.input).toMatchObject({ kind: 'options', select: { exactly: 2 } });
    expect(q.explain(verdictAllRight(q))).toBe(
      'Nation est le terminus de 2 lignes\u00a0: la 2, qui va jusqu’à Porte Dauphine et la 6, qui va jusqu’à Charles de Gaulle – Étoile.',
    );
  });

  it('en Saisie, la grille de toutes les pastilles remplace les 4 propositions', () => {
    const q = generators['ligne-du-terminus'](ctx(base, 3, 'saisie', { line: 'M13' }))!;
    expect(q.input).toMatchObject({ kind: 'pills', select: 'one' });
  });
});

describe('lignes-de-station', () => {
  const only = (id: string) => (s: { kind: string; id?: string }) =>
    s.kind === 'station' && s.id === id ? 1 : 0;

  it('Châtelet exige 1, 4, 7, 11 et 14', () => {
    const q = generators['lignes-de-station'](
      ctx(base, 1, 'choix', { weights: only('chatelet') }),
    )!;
    expect(q.prompt.plate).toBe('Châtelet');
    expect(q.expected).toEqual(['M1', 'M4', 'M7', 'M11', 'M14']);
    expect(q.tolerated).toBeUndefined();
    expect(q.explain(verdictAllRight(q))).toBe('Châtelet\u00a0: lignes 1, 4, 7, 11 et 14.');
  });

  it('Châtelet tolère le RER A, B et D en mode étendu', () => {
    const q = generators['lignes-de-station'](
      ctx(extended, 1, 'choix', { weights: only('chatelet') }),
    )!;
    expect(q.expected).toEqual(['M1', 'M4', 'M7', 'M11', 'M14']);
    expect(q.tolerated).toEqual(['RA', 'RB', 'RD']);
    expect(q.explain(verdictAllRight(q))).toBe(
      'Châtelet\u00a0: lignes 1, 4, 7, 11 et 14. Par un couloir, tu rejoins aussi le RER A, B et D à Châtelet – Les Halles.',
    );
  });

  it('Saint-Lazare tolère la 9 par les couloirs', () => {
    const q = generators['lignes-de-station'](
      ctx(base, 1, 'saisie', { weights: only('saint-lazare') }),
    )!;
    expect(q.tolerated).toEqual(['M9']);
    expect(q.explain(verdictAllRight(q))).toBe(
      'Saint-Lazare\u00a0: lignes 3, 12, 13 et 14. Par un couloir, tu rejoins aussi la ligne 9 à Havre – Caumartin et à Saint-Augustin.',
    );
  });

  it('tire environ 80 % de stations à plusieurs lignes', () => {
    let multi = 0;
    for (let seed = 1; seed <= RUNS; seed++) {
      const q = generators['lignes-de-station'](ctx(base, seed, 'choix'))!;
      if (q.expected.length >= 2) multi++;
    }
    expect(multi / RUNS).toBeGreaterThan(0.75);
    expect(multi / RUNS).toBeLessThan(0.85);
  });
});

describe('station-entre-lignes', () => {
  it('« 4 et 12 » n’a jamais deux bonnes réponses parmi les options', () => {
    const both = ['marcadet-poissonniers', 'montparnasse-bienvenue'];
    let seen = 0;
    for (let seed = 1; seed <= RUNS; seed++) {
      const q = generators['station-entre-lignes'](ctx(base, seed, 'choix', { line: 'M12' }))!;
      if (q.key !== 'station-entre-lignes:M4+M12') continue;
      seen++;
      const ids = q.input.kind === 'options' ? q.input.options.map((o) => o.id) : [];
      expect(ids.filter((id) => both.includes(id))).toHaveLength(1);
      const other = both.find((id) => id !== q.expected[0])!;
      expect(q.explain(verdictAllRight(q))).toContain(
        `Elles se croisent aussi à ${base.station(other)!.name}.`,
      );
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('en Saisie, chaque station qui relie les deux lignes est acceptée', () => {
    for (let seed = 1; seed <= RUNS; seed++) {
      const q = generators['station-entre-lignes'](ctx(base, seed, 'saisie', { line: 'M12' }))!;
      if (q.key !== 'station-entre-lignes:M4+M12') continue;
      expect(q.input).toMatchObject({ kind: 'text', slots: 1 });
      expect([...q.expected].sort()).toEqual(['marcadet-poissonniers', 'montparnasse-bienvenue']);
      const found: Verdict = {
        outcome: 'juste',
        found: ['montparnasse-bienvenue'],
        missed: [],
        extra: [],
      };
      expect(q.explain(found)).toBe(
        // La ligne imposée (Focus ligne) est nommée en premier.
        'Montparnasse – Bienvenüe relie la 12 et la 4. Elles se croisent aussi à Marcadet – Poissonniers.',
      );
      return;
    }
    throw new Error('paire 4 et 12 jamais tirée');
  });

  it('ne propose pas en leurre une station reliée à l’autre ligne par un couloir', () => {
    for (let seed = 1; seed <= RUNS; seed++) {
      const q = generators['station-entre-lignes'](ctx(base, seed, 'choix', { line: 'M2' }))!;
      const [a, b] = q.key.split(':')[1].split('+');
      for (const o of q.input.kind === 'options' ? q.input.options : []) {
        if (q.expected.includes(o.id)) continue;
        const s = base.station(o.id)!;
        const other = s.lineIds.includes(a) ? b : a;
        const walk = s.walkLinks.some((w) => base.station(w)!.lineIds.includes(other));
        expect(walk, `${q.key} : ${o.id}`).toBe(false);
      }
    }
  });
});

describe('station-suivante', () => {
  const q5 = (line: string, seed: number, mode: AnswerMode = 'choix') =>
    generators['station-suivante'](ctx(base, seed, mode, { line }))!;

  it('ne pose jamais de question sur un tronçon à sens unique', () => {
    for (const lineId of ['M7bis', 'M10']) {
      const line = base.line(lineId)!;
      const oneWay = new Set(line.oneWay!.flatMap((o) => o.stationIds));
      expect(oneWay.size).toBeGreaterThan(0);
      for (const step of stepsOf(line)) {
        for (const id of [step.a, step.b, step.c]) expect(oneWay.has(id), id).toBe(false);
      }
      for (let seed = 1; seed <= 200; seed++) {
        const q = q5(lineId, seed);
        const [a] = q.key.split(':')[2].split('>');
        for (const id of [a, ...q.expected]) expect(oneWay.has(id), q.key).toBe(false);
        expect(q.explain(verdictAllRight(q))).not.toMatch(
          new RegExp([...oneWay].map((id) => base.station(id)!.name).join('|')),
        );
      }
    }
  });

  it('ne demande jamais la station d’après le terminus, ni celle d’avant le terminus', () => {
    for (const line of base.lines) {
      for (const step of stepsOf(line)) {
        expect(line.terminus).toContain(step.towards);
        expect(step.b).not.toBe(step.towards);
        expect(step.a).not.toBe(step.towards);
      }
    }
  });

  it('lève l’ambiguïté de la fourche de la 7 par le terminus', () => {
    const steps = stepsOf(base.line('M7')!).filter((s) => s.a === 'maison-blanche');
    const towards = Object.fromEntries(steps.map((s) => [s.towards, s.b]));
    expect(Object.keys(towards).sort()).toEqual(
      ['la-courneuve-8-mai-1945', 'mairie-d-ivry', 'villejuif-louis-aragon'].sort(),
    );
    expect(towards['villejuif-louis-aragon']).not.toBe(towards['mairie-d-ivry']);
  });

  it('formule l’énoncé et l’explication', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const q = q5('M1', seed);
      expect(q.prompt.text).toMatch(
        /^Ligne 1, direction .+\u00a0: après .+, quelle est la station suivante\u00a0\?$/,
      );
      expect(q.explain(verdictAllRight(q))).toMatch(/^Direction .+\u00a0: .+ → .+ → .+\.$/);
    }
  });

  it('en Saisie, une station à trouver', () => {
    expect(q5('M1', 1, 'saisie').input).toMatchObject({ kind: 'text', slots: 1 });
  });
});

describe('intrus', () => {
  it('propose 3 stations de la ligne et un intrus à moins de 800 m', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const q = generators.intrus(ctx(base, seed, 'choix'))!;
      const lineId = q.key.split(':')[1];
      const line = base.line(lineId)!;
      const intrus = base.station(q.expected[0])!;
      expect(intrus.lineIds).not.toContain(lineId);
      const near = base.stationsOf(lineId).some((s) => distanceMeters(s, intrus) < NEAR_METERS);
      expect(near, q.key).toBe(true);
      const options = q.input.kind === 'options' ? q.input.options : [];
      expect(options.filter((o) => line.stationIds.includes(o.id))).toHaveLength(3);
      expect(q.explain(verdictAllRight(q))).toMatch(/ est sur .+, pas sur (la|le) .+\.$/);
    }
  });

  it('n’existe pas en Saisie', () => {
    expect(generators.intrus(ctx(base, 1, 'saisie'))).toBeNull();
  });
});

describe('plus-grosse-correspondance', () => {
  it('n’est posée que si le maximum est unique', () => {
    let asked = 0;
    for (const line of base.lines) {
      const counts = line.stationIds.map((id) => base.station(id)!.lineIds.length);
      const max = Math.max(...counts);
      const unique = counts.filter((c) => c === max).length === 1;
      const q = generators['plus-grosse-correspondance'](ctx(base, 1, 'choix', { line: line.id }));
      expect(q !== null, line.id).toBe(unique && max >= 2);
      if (q) asked++;
    }
    expect(asked).toBeGreaterThan(0);
    // La 3bis : Porte des Lilas et Gambetta ont chacune 2 lignes.
    expect(
      generators['plus-grosse-correspondance'](ctx(base, 1, 'choix', { line: 'M3bis' })),
    ).toBeNull();
  });

  it('cite les lignes de la station', () => {
    const q = generators['plus-grosse-correspondance'](ctx(base, 1, 'choix', { line: 'M1' }))!;
    expect(q.prompt.text).toBe(
      'Sur la ligne 1, quelle station a le plus de correspondances\u00a0?',
    );
    expect(q.explain(verdictAllRight(q))).toMatch(/^.+, avec \d\u00a0lignes\u00a0: [\d, et]+\.$/);
  });
});

describe('nombre-de-stations', () => {
  it('propose 4 fourchettes de 5 dont une seule contient la réponse', () => {
    for (const line of base.lines) {
      for (let seed = 1; seed <= 20; seed++) {
        const q = generators['nombre-de-stations'](ctx(base, seed, 'choix', { line: line.id }));
        if (line.stationIds.length < 5) {
          expect(q).toBeNull();
          continue;
        }
        const options = q!.input.kind === 'options' ? q!.input.options : [];
        expect(options).toHaveLength(4);
        for (const o of options) expect(o.label).toMatch(/^\d+ à \d+$/);
        const n = line.stationIds.length;
        const right = options.filter((o) => {
          const [low, high] = o.id.split('-').map(Number);
          return n >= low && n <= high && high - low === 4;
        });
        expect(right.map((o) => o.id)).toEqual(q!.expected);
      }
    }
  });

  it('n’a pas de maîtrise propre, et n’existe pas en Saisie', () => {
    const q = generators['nombre-de-stations'](ctx(base, 1, 'choix', { line: 'M7' }))!;
    expect(q.subject).toEqual({ kind: 'line', lineId: 'M7' });
    expect(q.explain(verdictAllRight(q))).toBe(
      `La ligne 7 compte ${base.line('M7')!.stationIds.length}\u00a0stations, toutes branches comprises.`,
    );
    expect(generators['nombre-de-stations'](ctx(base, 1, 'saisie'))).toBeNull();
  });
});
