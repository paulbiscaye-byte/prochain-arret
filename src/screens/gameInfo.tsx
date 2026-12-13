// Ce que l'accueil et la feuille de lancement disent de chaque jeu (docs/jeux.md, maquette 1).
// Les jeux sont rangés du plus facile au plus dur ; ceux qui ne sont pas construits sont absents.

import type { ReactNode } from 'react';
import { NBSP } from '../domain/questions/wording';
import type { ScopedNetwork } from '../domain/scope';
import type { GameId } from '../games';
import { CorrespondancesIcon, TerminusIcon } from '../ui/GameIcons';

export interface GameInfo {
  id: GameId;
  name: string;
  /** Une ligne sous le nom, sur l'accueil. */
  description: string;
  /** La phrase d'explication de la feuille de lancement. */
  explanation: string;
  level: string;
  icon: (net: ScopedNetwork) => ReactNode;
}

/** La ligne qui a le plus de terminus (la plus parlante pour le dessin). */
function mostForked(net: ScopedNetwork) {
  return [...net.lines].sort((a, b) => b.terminus.length - a.terminus.length)[0];
}

/** Les couleurs des trois premières lignes de la plus grosse correspondance. */
function hubColors(net: ScopedNetwork): [string, string, string] {
  const hub = [...net.stations].sort((a, b) => b.lineIds.length - a.lineIds.length)[0];
  const colors = (hub?.lineIds ?? []).map((id) => net.line(id)?.color ?? 'currentColor');
  while (colors.length < 3) colors.push(colors[colors.length - 1] ?? 'currentColor');
  return [colors[0], colors[1], colors[2]];
}

export const gameList: GameInfo[] = [
  {
    id: 'terminus',
    name: 'Terminus',
    description: 'Les deux bouts de chaque ligne',
    explanation: `Trouve les terminus de chaque ligne, et la ligne de chaque terminus. 10${NBSP}questions.`,
    level: 'Débutant',
    icon: (net) => <TerminusIcon color={mostForked(net)?.color ?? 'currentColor'} />,
  },
  {
    id: 'correspondances',
    name: 'Correspondances',
    description: 'Quelles lignes à quelle station',
    explanation: `Trouve les lignes qui s’arrêtent à une station, et la station qui relie deux lignes. 10${NBSP}questions.`,
    level: 'Moyen',
    icon: (net) => <CorrespondancesIcon colors={hubColors(net)} />,
  },
];

export function gameInfo(id: string): GameInfo | undefined {
  return gameList.find((g) => g.id === id);
}
