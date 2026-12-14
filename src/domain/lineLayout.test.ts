import { describe, expect, it } from 'vitest';
import { layoutStations, lineLayout, type TreeBranch } from './lineLayout';
import { realNetwork } from './testing/realNetwork';

const line = (id: string) => realNetwork.lines.find((l) => l.id === id)!;

describe('plan de ligne', () => {
  it.each(realNetwork.lines.map((l) => l.id))(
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

  it('le RER E : un tronc puis deux branches, comme la 7', () => {
    expect(lineLayout(line('RE')).map((b) => b.kind)).toEqual(['stations', 'fork']);
  });

  /** Les branches d'une arborescence : gare de départ, dernière gare, gare où elle rejoint. */
  function branches(root: TreeBranch): [string, string, string?][] {
    return root.children.flatMap((c) => [
      [c.from, c.branch.ids.at(-1)!, c.branch.rejoins] as [string, string, string?],
      ...branches(c.branch),
    ]);
  }

  it('le RER A : une arborescence, branches de Poissy, Saint-Germain et Boissy', () => {
    const [tree] = lineLayout(line('RA'));
    expect(tree.kind).toBe('tree');
    if (tree.kind !== 'tree') return;
    expect([tree.root.ids[0], tree.root.ids.at(-1)]).toEqual([
      'cergy-le-haut',
      'marne-la-vallee-chessy',
    ]);
    expect(branches(tree.root)).toEqual([
      ['vincennes', 'boissy-saint-leger', undefined],
      ['nanterre-prefecture', 'saint-germain-en-laye', undefined],
      ['maisons-laffitte', 'poissy', undefined],
    ]);
  });

  it('le RER D : les branches qui retrouvent la ligne le disent', () => {
    const [tree] = lineLayout(line('RD'));
    if (tree.kind !== 'tree') throw new Error('arborescence attendue');
    const rejoining = branches(tree.root).filter(([, , rejoins]) => rejoins);
    expect(rejoining.length).toBeGreaterThan(0);
    for (const [, , rejoins] of rejoining) {
      expect(line('RD').stationIds).toContain(rejoins);
    }
  });

  it.each(['RA', 'RB', 'RC', 'RD'])('%s : chaque trait du plan relie deux gares voisines', (id) => {
    const l = line(id);
    const [tree] = lineLayout(l);
    if (tree.kind !== 'tree') throw new Error('arborescence attendue');
    // Deux gares voisines : elles se suivent sur un des chemins de la ligne.
    const pairs = new Set(
      l.paths.flatMap((p) => p.slice(1).flatMap((b, i) => [`${p[i]}>${b}`, `${b}>${p[i]}`])),
    );
    const linked = (a: string, b: string) =>
      expect(pairs.has(`${a}>${b}`), `${a} – ${b}`).toBe(true);
    const walk = (b: TreeBranch) => {
      b.ids.slice(1).forEach((s, i) => linked(b.ids[i], s));
      for (const c of b.children) {
        expect(b.ids).toContain(c.from);
        linked(c.from, c.branch.ids[0]);
        if (c.branch.rejoins) linked(c.branch.ids.at(-1)!, c.branch.rejoins);
        walk(c.branch);
      }
    };
    walk(tree.root);
  });
});
