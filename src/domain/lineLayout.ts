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

export type LayoutBlock =
  /** Stations sur le trait principal, de haut en bas. */
  | { kind: 'stations'; ids: string[] }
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

/** Les blocs du plan d'une ligne, de haut en bas. */
export function lineLayout(line: Line): LayoutBlock[] {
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
  // Pas de tronc commun : chaque chemin en colonne (RER à plusieurs branches, T5.2).
  return [{ kind: 'fork', branches: paths.map((p) => [...p]) }];
}

/** Toutes les stations du plan, dans l'ordre d'affichage. */
export function layoutStations(blocks: readonly LayoutBlock[]): string[] {
  return blocks.flatMap((b) =>
    b.kind === 'stations'
      ? b.ids
      : b.kind === 'loop'
        ? b.columns.flatMap((c) => c.ids)
        : b.branches.flat(),
  );
}
