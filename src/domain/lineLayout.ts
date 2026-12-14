// Mise en page d'un plan de ligne (docs/design.md, Plan de ligne) : des blocs de stations
// les uns sous les autres, une fourche en colonnes, ou une boucle à sens unique. Le calcul
// est pur et testé ; le dessin est dans src/ui/LineDiagram.tsx.

import type { Line } from './network';

export interface LoopColumn {
  /** Stations dans l'ordre d'affichage, de haut en bas. */
  ids: string[];
  /** Terminus vers lequel on roule sur ce côté de la boucle. */
  towards: string;
  /** Sens de circulation à l'écran. */
  arrow: 'down' | 'up';
}

/**
 * Une branche d'un plan en arborescence (RER) : ses stations de haut en bas, et les branches
 * qui partent de certaines d'entre elles, dessinées en retrait juste sous leur station.
 */
export interface TreeBranch {
  /** Stations dans l'ordre d'affichage. La première suit la station `from` du parent. */
  ids: string[];
  /** Branches qui partent d'une station de `ids`, dans l'ordre où le calcul les trouve (plus longues d'abord) ; le dessin les pose sous leur gare `from`. */
  children: { from: string; branch: TreeBranch }[];
  /** Station où la branche retrouve le reste de la ligne (un autre itinéraire), sinon absente. */
  rejoins?: string;
}

export type LayoutBlock =
  /** Stations sur le trait principal, de haut en bas. */
  | { kind: 'stations'; ids: string[] }
  /** Arborescence : le plus long chemin, puis les branches en retrait (RER, plus de deux branches). */
  | { kind: 'tree'; root: TreeBranch }
  /** Le trait se sépare en colonnes, une par branche (chaque branche finit à un terminus). */
  | { kind: 'fork'; branches: string[][] }
  /** Des branches (chacune partant d'un terminus) se rejoignent sur le trait principal. */
  | { kind: 'join'; branches: string[][] }
  /** Boucle à sens unique : deux colonnes qui se séparent puis se rejoignent. */
  | { kind: 'loop'; columns: [LoopColumn, LoopColumn] };

function commonPrefix(paths: string[][]): number {
  let k = 0;
  while (paths.every((p) => k < p.length && p[k] === paths[0][k])) k++;
  return k;
}

function commonSuffix(paths: string[][]): number {
  let k = 0;
  const at = (p: string[]) => p[p.length - 1 - k];
  while (paths.every((p) => k < p.length && at(p) === at(paths[0]))) k++;
  return k;
}

/** Une boucle à sens unique sur une ligne à un seul chemin (la 10, la 7bis). */
function loopLayout(line: Line, path: string[]): LayoutBlock[] | null {
  const oneWay = line.oneWay ?? [];
  if (oneWay.length !== 2) return null;
  const onPath = oneWay.find((o) => o.stationIds.every((id) => path.includes(id)));
  const other = oneWay.find((o) => o !== onPath);
  if (!onPath || !other || other.stationIds.some((id) => path.includes(id))) return null;
  const i = path.indexOf(onPath.stationIds[0]);
  const j = i + onPath.stationIds.length - 1;
  // Le tronçon du chemin doit être d'un seul tenant et dans le même ordre.
  if (onPath.stationIds.some((id, k) => path[i + k] !== id)) return null;
  const downward = (towards: string) => path.indexOf(towards) > j;
  const otherDown = downward(other.towards);
  return [
    ...(i > 0 ? [{ kind: 'stations' as const, ids: path.slice(0, i) }] : []),
    {
      kind: 'loop',
      columns: [
        {
          ids: path.slice(i, j + 1),
          towards: onPath.towards,
          arrow: downward(onPath.towards) ? 'down' : 'up',
        },
        {
          // On roule vers le haut de l'écran : l'ordre de passage est lu de bas en haut.
          ids: otherDown ? [...other.stationIds] : [...other.stationIds].reverse(),
          towards: other.towards,
          arrow: otherDown ? 'down' : 'up',
        },
      ],
    },
    ...(j + 1 < path.length ? [{ kind: 'stations' as const, ids: path.slice(j + 1) }] : []),
  ];
}

/**
 * Plan en arborescence, pour toute forme de ligne : le plus long chemin de haut en bas, puis,
 * tant qu'il reste des stations, le plus long tronçon d'un chemin qui n'est pas encore placé.
 * Il part de la station placée qui le précède (ou qui le suit, en le lisant à l'envers, s'il
 * finit à un terminus), et `rejoins` note la station placée où il retrouve la ligne.
 */
export function treeLayout(line: Line): LayoutBlock[] {
  const paths = line.paths.filter((p) => p.length > 0);
  const spine = paths.reduce<string[]>((a, b) => (b.length > a.length ? b : a), []);
  const root: TreeBranch = { ids: [...spine], children: [] };
  const owner = new Map<string, TreeBranch>(spine.map((id) => [id, root]));
  const extra: string[] = [];

  for (;;) {
    let best: { ids: string[]; from: string; rejoins?: string } | undefined;
    for (const path of paths) {
      let k = 0;
      while (k < path.length) {
        if (owner.has(path[k])) {
          k++;
          continue;
        }
        let end = k;
        while (end < path.length && !owner.has(path[end])) end++;
        const before = k > 0 ? path[k - 1] : undefined;
        const after = end < path.length ? path[end] : undefined;
        const run = path.slice(k, end);
        if (!best || run.length > best.ids.length) {
          if (before) best = { ids: run, from: before, rejoins: after };
          else if (after) best = { ids: run.reverse(), from: after };
        }
        k = end;
      }
    }
    if (!best) break;
    const branch: TreeBranch = { ids: best.ids, children: [] };
    if (best.rejoins) branch.rejoins = best.rejoins;
    owner.get(best.from)!.children.push({ from: best.from, branch });
    for (const id of best.ids) owner.set(id, branch);
  }
  // Une station qu'aucun chemin ne relie au reste (ne devrait pas arriver) : à la fin.
  for (const id of line.stationIds) if (!owner.has(id)) extra.push(id);
  return [
    { kind: 'tree', root },
    ...(extra.length > 0 ? [{ kind: 'stations' as const, ids: extra }] : []),
  ];
}

function treeStations(branch: TreeBranch): string[] {
  return branch.ids.flatMap((id) => [
    id,
    ...branch.children.filter((c) => c.from === id).flatMap((c) => treeStations(c.branch)),
  ]);
}

/** Les blocs du plan d'une ligne, de haut en bas. */
export function lineLayout(line: Line): LayoutBlock[] {
  const simple = simpleLayout(line);
  const ids = layoutStations(simple);
  // Plus de deux branches, ou des chemins qui se séparent puis se retrouvent (RER) : arborescence.
  const fits =
    new Set(ids).size === ids.length &&
    ids.length === new Set(line.stationIds).size &&
    simple.every((b) => (b.kind === 'fork' || b.kind === 'join' ? b.branches.length <= 2 : true));
  return fits ? simple : treeLayout(line);
}

/** Tronc commun et fourche, branches qui se rejoignent, ou boucle (métro, tram, RER E). */
function simpleLayout(line: Line): LayoutBlock[] {
  const paths = line.paths.filter((p) => p.length > 0);
  if (paths.length === 0) return [{ kind: 'stations', ids: [...line.stationIds] }];
  if (paths.length === 1) {
    return loopLayout(line, paths[0]) ?? [{ kind: 'stations', ids: [...paths[0]] }];
  }
  const prefix = commonPrefix(paths);
  if (prefix > 0) {
    return [
      { kind: 'stations', ids: paths[0].slice(0, prefix) },
      { kind: 'fork', branches: paths.map((p) => p.slice(prefix)) },
    ];
  }
  const suffix = commonSuffix(paths);
  if (suffix > 0) {
    return [
      { kind: 'join', branches: paths.map((p) => p.slice(0, p.length - suffix)) },
      { kind: 'stations', ids: paths[0].slice(paths[0].length - suffix) },
    ];
  }
  // Pas de tronc commun : chaque chemin en colonne (écarté par lineLayout s'il se répète).
  return [{ kind: 'fork', branches: paths.map((p) => [...p]) }];
}

/** Toutes les stations du plan, dans l'ordre d'affichage. */
export function layoutStations(blocks: readonly LayoutBlock[]): string[] {
  return blocks.flatMap((b) =>
    b.kind === 'stations'
      ? b.ids
      : b.kind === 'tree'
        ? treeStations(b.root)
        : b.kind === 'loop'
          ? b.columns.flatMap((c) => c.ids)
          : b.branches.flat(),
  );
}
