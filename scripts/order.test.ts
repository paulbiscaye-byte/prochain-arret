import { describe, expect, it } from 'vitest';
import { orderLine } from './order.ts';

// Des lignes inventées : une lettre par station, placée sur une carte.
const POSITIONS: Record<string, [lat: number, lon: number]> = {
  A: [48.85, 2.3],
  B: [48.85, 2.31],
  C: [48.85, 2.32],
  D: [48.85, 2.33],
  E: [48.85, 2.34],
  F: [48.86, 2.34], // branche nord, au même niveau que E
  G: [48.86, 2.33],
  X: [48.84, 2.32],
  N: [48.9, 2.3], // au nord de A
};
const position = (id: string) => ({ lat: POSITIONS[id][0], lon: POSITIONS[id][1] });

/** "ABC" et son retour "CBA". */
const bothWays = (path: string) => [[...path], [...path].reverse()];
const order = (sequences: string[][]) => orderLine(sequences, position);

describe('orderLine', () => {
  it('garde le parcours complet d’une ligne simple, d’ouest en est', () => {
    expect(order(bothWays('ABCDE').reverse())).toEqual({
      stationIds: [...'ABCDE'],
      terminus: ['A', 'E'],
      paths: [[...'ABCDE']],
      oneWay: [],
    });
  });

  it('part du nord quand la ligne est plutôt nord-sud', () => {
    expect(order(bothWays('AN')).paths).toEqual([['N', 'A']]);
  });

  it('écarte les services partiels et les trajets qui sautent des stations', () => {
    const line = order([...bothWays('ABCDE'), ...bothWays('BCD'), ...bothWays('ABDE')]);
    expect(line.paths).toEqual([[...'ABCDE']]);
    expect(line.terminus).toEqual(['A', 'E']);
  });

  it('ne prend pas pour terminus un départ en cours de ligne', () => {
    // Comme Porte d’Auteuil sur la 10 : un trajet part de X et rejoint la ligne en B.
    const line = order([[...'ABXCD'], [...'DCBA'], [...'XBA'], [...'XCD']]);
    expect(line.terminus).toEqual(['A', 'D']);
    expect(line.oneWay).toEqual([{ stationIds: ['X'], towards: 'D' }]);
  });

  it('fait partir les deux branches d’une fourche du terminus commun', () => {
    const line = order([...bothWays('ABCDE'), ...bothWays('ABCGF')]);
    // La branche de gauche est celle de l’ouest.
    expect(line.paths).toEqual([[...'ABCDE'], [...'ABCGF']]);
    expect(line.terminus).toEqual(['A', 'E', 'F']);
    expect(line.stationIds).toEqual([...'ABCDEGF']);
  });

  it('décrit une boucle en sens unique, dans les deux sens', () => {
    // Aller A B C G E, retour E D X B A.
    const line = order([
      ['A', 'B', 'C', 'G', 'E'],
      ['E', 'D', 'X', 'B', 'A'],
    ]);
    expect(line.paths).toEqual([['A', 'B', 'C', 'G', 'E']]);
    expect(line.stationIds).toEqual(['A', 'B', 'C', 'G', 'X', 'D', 'E']);
    expect(line.oneWay).toEqual([
      { stationIds: ['C', 'G'], towards: 'E' },
      { stationIds: ['D', 'X'], towards: 'A' },
    ]);
  });

  it('refuse deux parcours différents dans le même sens (métro et tram)', () => {
    expect(() => order([...bothWays('ABCE'), [...'ADE']])).toThrow(/un seul parcours par sens/);
  });

  it('refuse une ligne parcourue dans un seul sens (métro et tram)', () => {
    expect(() => order([[...'ABC']])).toThrow(/un seul parcours par sens/);
  });
});

describe('orderLine, trains directs (RER)', () => {
  const express = (sequences: string[][]) => orderLine(sequences, position, { express: true });

  it('remet les gares sautées par un train direct qui va plus loin', () => {
    // Le seul train jusqu’à E saute C ; un omnibus dessert A-B-C-D.
    const line = express([[...'ABDE'], [...'EDBA'], ...bothWays('ABCD')]);
    expect(line.paths).toEqual([[...'ABCDE']]);
    expect(line.oneWay).toEqual([]);
  });

  it('deux parcours entre deux terminus : deux chemins ; un seul sens : un chemin', () => {
    const line = express([...bothWays('ABCE'), [...'ADE']]);
    expect(line.paths).toEqual([[...'ABCE'], [...'ADE']]);
    expect(line.oneWay).toEqual([]);
    expect(express([[...'CBA']]).paths).toEqual([[...'ABC']]);
  });

  it('garde une branche qui finit à une gare traversée par d’autres trains', () => {
    // A-B-C-D, et une branche E-C qui finit à C, au milieu de la ligne.
    const line = express([...bothWays('ABCD'), [...'EC'], [...'CE']]);
    expect(line.stationIds.toSorted()).toEqual([...'ABCDE']);
    expect(line.terminus).toContain('E');
  });

  it('ne fait pas de détour par une autre branche', () => {
    // A-B-C-D-E en ligne droite, et un trajet A-X-E par le sud : X reste sur son chemin.
    const line = express([...bothWays('ABCDE'), [...'AXE'], [...'EXA']]);
    expect(line.paths).toEqual([[...'ABCDE'], [...'AXE']]);
  });
});
