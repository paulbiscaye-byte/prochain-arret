// Tests de propriétés des générateurs (docs/architecture.md, Contrats du moteur de questions) :
// 1 000 tirages par type et par mode, sur tout le réseau.

import { describe, expect, it } from 'vitest';
import type { Network } from '../network';
import { createRng } from '../rng';
import { scopeNetwork, type ScopedNetwork } from '../scope';
import { realNetwork } from '../testing/realNetwork';
import { generators, questionTypes } from './registry';
import type { AnswerMode, GenContext, Question, QuestionTypeId, Subject, Verdict } from './types';

const RUNS = 1000;
const base = scopeNetwork(realNetwork, 'base');

/** Le vrai réseau plus trois RER inventés qui passent à Châtelet – Les Halles, reliée à Châtelet par un couloir. */
function withRer(): Network {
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
    lines: [...realNetwork.lines, ...rer],
    stations: [
      ...realNetwork.stations.map((s) =>
        s.id === 'chatelet' ? { ...s, walkLinks: [...s.walkLinks, hub] } : s,
      ),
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
  const [, rest] = q.key.split(':');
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
  // Et toutes les réponses vraies sont attendues (en Choix de Q4, une seule figure parmi les options).
  if (!(q.type === 'station-entre-lignes' && mode === 'choix')) {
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
          expect(q, `graine ${seed}`).not.toBeNull();
          checkQuestion(net, q!, type, mode);
        }
      });
    }
  }

  it('respecte la ligne imposée', () => {
    for (const mode of ['choix', 'saisie'] as const) {
      for (const line of base.lines) {
        for (let seed = 1; seed <= 20; seed++) {
          const q = generate(ctx(base, seed, mode, { line: line.id }));
          expect(q, `${line.id}, graine ${seed}`).not.toBeNull();
          const [, rest] = q!.key.split(':');
          const touches =
            type === 'terminus-de-ligne'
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
    for (let i = 0; i < 2000; i++) {
      const q = generate(ctx(base, i, 'saisie', { exclude }));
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
        'Montparnasse – Bienvenüe relie la 4 et la 12. Elles se croisent aussi à Marcadet – Poissonniers.',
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
