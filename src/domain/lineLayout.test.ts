import { describe, expect, it } from 'vitest';
import { layoutStations, lineLayout } from './lineLayout';
import { realNetwork } from './testing/realNetwork';

const line = (id: string) => realNetwork.lines.find((l) => l.id === id)!;

describe('plan de ligne', () => {
  // Le RER, avec plus de deux branches, attend T5.2 (docs/roadmap.md).
  it.each(realNetwork.lines.filter((l) => l.mode !== 'rer').map((l) => l.id))(
    '%s : chaque station une fois, rien de plus',
    (id) => {
      const ids = layoutStations(lineLayout(line(id)));
      expect(new Set(ids).size).toBe(ids.length);
      expect([...ids].sort()).toEqual([...line(id).stationIds].sort());
    },
  );

  it('une ligne simple : un seul bloc, d’un terminus à l’autre', () => {
    const blocks = lineLayout(line('M1'));
    expect(blocks).toHaveLength(1);
    const ids = layoutStations(blocks);
    expect(line('M1').terminus).toEqual(expect.arrayContaining([ids[0], ids[ids.length - 1]]));
  });

  it('la 7 : un tronc jusqu’à Maison Blanche, puis deux branches', () => {
    const [trunk, fork] = lineLayout(line('M7'));
    expect(trunk.kind === 'stations' && trunk.ids.at(-1)).toBe('maison-blanche');
    expect(fork.kind).toBe('fork');
    if (fork.kind !== 'fork') return;
    expect(fork.branches.map((b) => b.at(-1)).sort()).toEqual(
      ['mairie-d-ivry', 'villejuif-louis-aragon'].sort(),
    );
  });

  it('la 13 : deux branches au nord', () => {
    const blocks = lineLayout(line('M13'));
    expect(blocks.map((b) => b.kind)).toEqual(['stations', 'fork']);
  });

  it('la 10 : une boucle à Auteuil, dans les deux sens', () => {
    const blocks = lineLayout(line('M10'));
    expect(blocks.map((b) => b.kind)).toEqual(['stations', 'loop', 'stations']);
    const loop = blocks[1];
    if (loop.kind !== 'loop') return;
    expect(loop.columns[0]).toEqual({
      ids: ['michel-ange-molitor', 'chardon-lagache', 'mirabeau'],
      towards: 'gare-d-austerlitz',
      arrow: 'down',
    });
    // Vers Boulogne, on passe par Église d'Auteuil puis Porte d'Auteuil : de bas en haut.
    expect(loop.columns[1]).toEqual({
      ids: ['porte-d-auteuil', 'michel-ange-auteuil', 'eglise-d-auteuil'],
      towards: 'boulogne-pont-de-saint-cloud',
      arrow: 'up',
    });
  });

  it('la 7bis : la boucle mène au terminus Pré-Saint-Gervais', () => {
    const blocks = lineLayout(line('M7bis'));
    expect(blocks.map((b) => b.kind)).toEqual(['stations', 'loop', 'stations']);
    expect(blocks[2]).toEqual({ kind: 'stations', ids: ['pre-saint-gervais'] });
    if (blocks[1].kind !== 'loop') return;
    expect(blocks[1].columns.map((c) => [c.ids, c.arrow])).toEqual([
      [['place-des-fetes'], 'down'],
      [['danube'], 'up'],
    ]);
  });
});
