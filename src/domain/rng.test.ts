import { describe, expect, it } from 'vitest';
import { createRng } from './rng';

describe('createRng', () => {
  it('donne la même suite pour la même graine', () => {
    const a = createRng(42);
    const b = createRng(42);
    const suiteA = Array.from({ length: 20 }, () => a.next());
    const suiteB = Array.from({ length: 20 }, () => b.next());
    expect(suiteA).toEqual(suiteB);
  });

  it('donne des suites différentes pour des graines différentes', () => {
    expect(createRng(1).next()).not.toBe(createRng(2).next());
  });

  it('reste dans [0, 1) et répartit à peu près également', () => {
    const rng = createRng(7);
    const buckets = [0, 0, 0, 0];
    for (let i = 0; i < 4000; i++) {
      const x = rng.next();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      buckets[rng.int(4)] += 1;
    }
    for (const count of buckets) expect(count).toBeGreaterThan(850);
  });

  it('int refuse un maximum invalide', () => {
    const rng = createRng(1);
    expect(() => rng.int(0)).toThrow();
    expect(() => rng.int(2.5)).toThrow();
  });

  it('pick prend un élément de la liste et refuse une liste vide', () => {
    const rng = createRng(3);
    for (let i = 0; i < 50; i++) expect(['a', 'b', 'c']).toContain(rng.pick(['a', 'b', 'c']));
    expect(() => rng.pick([])).toThrow();
  });

  it('shuffle garde les mêmes éléments sans toucher à la liste reçue', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const shuffled = createRng(5).shuffle(items);
    expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...shuffled].sort((x, y) => x - y)).toEqual(items);
    expect(shuffled).not.toEqual(items);
  });
});
