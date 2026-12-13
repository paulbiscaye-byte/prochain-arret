import { describe, expect, it } from 'vitest';
import type { Question, QuestionInput } from './questions/types';
import { classifyTyped, formatPoints, judge, saisieProgress } from './scoring';

function question(input: QuestionInput, expected: string[], tolerated?: string[]): Question {
  return {
    key: 'test',
    type: 'lignes-de-station',
    subject: { kind: 'station', id: 'x' },
    prompt: { text: 'Test' },
    input,
    expected,
    tolerated,
    explain: () => '',
  };
}

const options = (ids: string[], select: 'one' | { exactly: number }): QuestionInput => ({
  kind: 'options',
  options: ids.map((id) => ({ id, label: id })),
  select,
});

describe('judge · choix unique', () => {
  const q = question(options(['a', 'b', 'c', 'd'], 'one'), ['a']);
  it('juste ou faux, jamais presque', () => {
    expect(judge(q, { ids: ['a'] }).outcome).toBe('juste');
    expect(judge(q, { ids: ['b'] })).toEqual({
      outcome: 'faux',
      found: [],
      missed: ['a'],
      extra: ['b'],
    });
    expect(judge(q, { ids: [] }).outcome).toBe('faux');
  });
});

describe('judge · choix multiple (Q3, grille de pastilles)', () => {
  const pills: QuestionInput = {
    kind: 'pills',
    lineIds: ['M1', 'M4', 'M7', 'M11', 'M14', 'RA'],
    select: 'any',
  };
  // Châtelet : 1, 4, 7, 11 et 14 exigées ; RER A toléré (couloir).
  const q = question(pills, ['M1', 'M4', 'M7', 'M11', 'M14'], ['RA']);

  it('ensemble exact : juste, la ligne tolérée cochée ou non', () => {
    expect(judge(q, { ids: ['M1', 'M4', 'M7', 'M11', 'M14'] }).outcome).toBe('juste');
    expect(judge(q, { ids: ['M1', 'M4', 'M7', 'M11', 'M14', 'RA'] })).toMatchObject({
      outcome: 'juste',
      extra: [],
    });
  });

  it('un oubli ou un en trop : presque', () => {
    expect(judge(q, { ids: ['M1', 'M4', 'M7', 'M11'] })).toMatchObject({
      outcome: 'presque',
      missed: ['M14'],
    });
    expect(judge(q, { ids: ['M1', 'M4', 'M7', 'M11', 'M14', 'M2'] })).toMatchObject({
      outcome: 'presque',
      extra: ['M2'],
    });
  });

  it('rien de juste n’est jamais presque', () => {
    const single = question(pills, ['M2']);
    expect(judge(single, { ids: [] }).outcome).toBe('faux');
  });

  it('un oubli et un en trop : faux', () => {
    expect(judge(q, { ids: ['M1', 'M4', 'M7', 'M11', 'M2'] }).outcome).toBe('faux');
  });

  it('une réponse donnée deux fois ne compte qu’une fois', () => {
    expect(judge(q, { ids: ['M1', 'M1', 'M4', 'M7', 'M11', 'M14'] }).outcome).toBe('juste');
  });
});

describe('judge · exactement n propositions (Q1)', () => {
  const q = question(options(['t1', 't2', 't3', 'd1', 'd2', 'd3'], { exactly: 3 }), [
    't1',
    't2',
    't3',
  ]);
  it('une proposition fausse à la place d’une juste : presque', () => {
    expect(judge(q, { ids: ['t1', 't2', 't3'] }).outcome).toBe('juste');
    expect(judge(q, { ids: ['t1', 't2', 'd1'] })).toMatchObject({
      outcome: 'presque',
      missed: ['t3'],
      extra: ['d1'],
    });
    expect(judge(q, { ids: ['t1', 'd1', 'd2'] }).outcome).toBe('faux');
  });
});

describe('judge · saisie', () => {
  const q1 = question({ kind: 'text', slots: 2, candidates: [] }, ['a', 'b']);
  it('suit le tableau de jeux.md', () => {
    expect(judge(q1, { ids: ['a', 'b'] }).outcome).toBe('juste');
    expect(judge(q1, { ids: ['x', 'a', 'b'] }).outcome).toBe('presque');
    expect(judge(q1, { ids: ['a'] }).outcome).toBe('presque');
    expect(judge(q1, { ids: ['a', 'x'] }).outcome).toBe('faux');
    expect(judge(q1, { ids: ['x', 'y'] }).outcome).toBe('faux');
    expect(judge(q1, { ids: [] }).outcome).toBe('faux');
    expect(judge(q1, { ids: ['x', 'y', 'a'] }).outcome).toBe('faux');
  });

  // Q4 : toutes les stations communes sont justes, une seule à trouver.
  const q4 = question({ kind: 'text', slots: 1, candidates: [] }, ['marcadet', 'montparnasse']);
  it('Q4 : une station commune suffit, les autres ne sont pas oubliées', () => {
    expect(judge(q4, { ids: ['montparnasse'] })).toEqual({
      outcome: 'juste',
      found: ['montparnasse'],
      missed: [],
      extra: [],
    });
    expect(judge(q4, { ids: ['x', 'marcadet'] }).outcome).toBe('presque');
    expect(judge(q4, { ids: ['x', 'y'] }).outcome).toBe('faux');
    // Passer sans rien trouver n'est pas « presque ».
    expect(judge(q4, { ids: [] })).toMatchObject({
      outcome: 'faux',
      missed: ['marcadet', 'montparnasse'],
    });
    expect(judge(q4, { ids: ['x'] }).outcome).toBe('faux');
  });

  it('s’arrête à la deuxième erreur ou quand tout est trouvé', () => {
    expect(saisieProgress(q1, ['a']).done).toBe(false);
    expect(saisieProgress(q1, ['x', 'a']).done).toBe(false);
    expect(saisieProgress(q1, ['a', 'b']).done).toBe(true);
    expect(saisieProgress(q1, ['x', 'y'])).toEqual({ found: [], errors: ['x', 'y'], done: true });
    expect(saisieProgress(q4, ['marcadet']).done).toBe(true);
  });

  it('classe chaque station reconnue', () => {
    expect(classifyTyped(q1, [], 'a')).toBe('trouvee');
    expect(classifyTyped(q1, ['a'], 'a')).toBe('deja');
    expect(classifyTyped(q1, ['x'], 'x')).toBe('deja');
    expect(classifyTyped(q1, [], 'x')).toBe('fausse');
  });
});

describe('formatPoints', () => {
  it('écrit les demi-points avec une virgule', () => {
    expect(formatPoints(7.5)).toBe('7,5');
    expect(formatPoints(10)).toBe('10');
    expect(formatPoints(0)).toBe('0');
  });
});
