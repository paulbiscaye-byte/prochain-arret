import { describe, expect, it } from 'vitest';
import { editDistance, match, maxTypos, type MatchResult } from './match';
import { scopeNetwork } from './scope';
import { realNetwork } from './testing/realNetwork';

const net = scopeNetwork(realNetwork, 'base');
const all = net.stations;
const line7 = net.stationsOf('M7');

/** Résumé lisible d'un résultat : « exact:chatelet », « ambigu:a,b », « aucun ». */
function summary(result: MatchResult): string {
  switch (result.kind) {
    case 'exact':
    case 'corrige':
      return `${result.kind}:${result.station.id}`;
    case 'ambigu':
      return `ambigu:${result.stations.map((s) => s.id).join(',')}`;
    case 'aucun':
      return 'aucun';
  }
}

describe('editDistance (Damerau-Levenshtein)', () => {
  it('compte ajouts, suppressions, remplacements et inversions', () => {
    expect(editDistance('tolbiac', 'tolbiac')).toBe(0);
    expect(editDistance('tolbiak', 'tolbiac')).toBe(1);
    expect(editDistance('gare du nrd', 'gare du nord')).toBe(1);
    expect(editDistance('chatelte', 'chatelet')).toBe(1);
    expect(editDistance('', 'abc')).toBe(3);
    expect(editDistance('abc', '')).toBe(3);
  });
});

describe('maxTypos', () => {
  it('suit les seuils de jeux.md', () => {
    expect(maxTypos(4)).toBe(0);
    expect(maxTypos(5)).toBe(1);
    expect(maxTypos(9)).toBe(1);
    expect(maxTypos(10)).toBe(2);
  });
});

describe('match : entrées réelles (architecture.md)', () => {
  it.each([
    ['chatelet', 'exact:chatelet'],
    // « Châtelet – Les Halles » est une gare du RER : en périmètre Métro, rien ne correspond.
    ['chatelet les halles', 'aucun'],
    ['st lazare', 'exact:saint-lazare'],
    ['montparnasse', 'exact:montparnasse-bienvenue'],
    ['tolbiak', 'corrige:tolbiac'],
    ['louis aragon', 'exact:villejuif-louis-aragon'],
    ['gare du nrd', 'corrige:gare-du-nord'],
    ['pere lachaise', 'exact:pere-lachaise'],
    ['Porte de la villette', 'exact:porte-de-la-villette'],
  ])('« %s » → %s', (input, expected) => {
    expect(summary(match(input, all))).toBe(expected);
  });

  it('« villejuif » est ambigu sur la 7', () => {
    const result = match('villejuif', line7);
    expect(result.kind).toBe('ambigu');
    if (result.kind === 'ambigu') {
      expect(result.stations.map((s) => s.id).sort()).toEqual([
        'villejuif-leo-lagrange',
        'villejuif-louis-aragon',
        'villejuif-paul-vaillant-couturier',
      ]);
    }
  });

  it('« villejuif » est ambigu sur tout le réseau, avec les quatre stations', () => {
    const result = match('villejuif', all);
    expect(result.kind).toBe('ambigu');
    if (result.kind === 'ambigu') expect(result.stations).toHaveLength(4);
  });
});

describe('match : règles', () => {
  it('garde le texte tapé tel quel', () => {
    expect(match('  Tolbiak ', all)).toMatchObject({ kind: 'corrige', typed: '  Tolbiak ' });
  });

  it('ne reconnaît rien pour une saisie vide ou inconnue', () => {
    expect(match('', all).kind).toBe('aucun');
    expect(match('   ', all).kind).toBe('aucun');
    expect(match('tour eiffel', all).kind).toBe('aucun');
  });

  it('ne cherche que parmi les candidats', () => {
    expect(
      match(
        'chatelet',
        line7.filter((s) => s.id !== 'chatelet'),
      ).kind,
    ).toBe('aucun');
    expect(summary(match('gare du nord', line7))).toBe('aucun');
  });

  it('préfère le nom exact à une faute de frappe vers une autre station', () => {
    expect(summary(match('saint michel', all))).toBe('exact:saint-michel');
    expect(summary(match('michel bizot', all))).toBe('exact:michel-bizot');
  });

  it('ne tolère aucune faute sous 5 caractères', () => {
    expect(match('cite', all).kind).toBe('exact');
    expect(match('cit', all).kind).toBe('aucun');
  });

  it('tolère une faute de 5 à 9 caractères, deux à partir de 10', () => {
    expect(summary(match('tolbac', all))).toBe('corrige:tolbiac');
    expect(match('tlbac', all).kind).toBe('aucun');
    expect(match('tolbiacxx', all).kind).toBe('aucun');
    expect(summary(match('gare du nr', all))).toBe('corrige:gare-du-nord');
  });

  it('corrige vers le seul candidat à la distance minimale', () => {
    expect(summary(match('gare de l es', all))).toBe('corrige:gare-de-l-est');
  });

  it('ne choisit pas entre deux stations à la même distance', () => {
    // Deux stations inventées, chacune à une lettre de « marcel ».
    const station = (id: string, name: string) => ({
      id,
      name,
      aliases: [],
      lineIds: [],
      walkLinks: [],
      lat: 0,
      lon: 0,
      zdc: 0,
    });
    const tie = match('marcel', [station('a', 'Marcet'), station('b', 'Marcek')]);
    expect(summary(tie)).toBe('ambigu:a,b');
  });

  it('un mot partagé demande de préciser, avec toutes les stations qui le contiennent', () => {
    const ids = (input: string) => {
      const result = match(input, all);
      return result.kind === 'ambigu' ? result.stations.map((s) => s.id).sort() : result.kind;
    };
    expect(ids('pantin')).toEqual(
      expect.arrayContaining([
        'eglise-de-pantin',
        'porte-de-pantin',
        'bobigny-pantin-raymond-queneau',
      ]),
    );
    expect(ids('auteuil')).toEqual(
      expect.arrayContaining(['porte-d-auteuil', 'eglise-d-auteuil', 'michel-ange-auteuil']),
    );
    expect(ids('montreuil')).toEqual(expect.arrayContaining(['mairie-de-montreuil']));
  });

  it('un mot trop court pour être un alias demande de préciser, même avec un seul candidat', () => {
    expect(summary(match('alma', all))).toBe('ambigu:alma-marceau');
  });
});
