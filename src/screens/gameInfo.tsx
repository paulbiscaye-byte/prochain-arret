// Ce que l'accueil et la feuille de lancement disent de chaque jeu (docs/jeux.md, maquette 1).
// Les jeux sont rangés du plus facile au plus dur ; ceux qui ne sont pas construits sont absents.

import type { ReactNode } from 'react';
import { NBSP } from '../domain/questions/wording';
import type { ScopedNetwork } from '../domain/scope';
import { games, type GameId } from '../games';
import type { Progress } from '../domain/session';
import {
  CorrespondancesIcon,
  DailyIcon,
  ExpressIcon,
  LineIcon,
  TerminusIcon,
} from '../ui/GameIcons';
import { scoreLabel } from '../ui/labels';
import { LinePill } from '../ui/LinePill';

export interface GameInfo {
  id: GameId;
  name: string;
  /** Une ligne sous le nom, sur l'accueil. */
  description: string;
  /** La phrase d'explication de la feuille de lancement. */
  explanation: string;
  level: string;
  /** `line` : la ligne choisie pour ce jeu, s'il en a une (Focus ligne). */
  icon: (net: ScopedNetwork, line?: string) => ReactNode;
  /** Remplace la description selon la progression (Défi du jour : « Fait : 4,5 / 5 »). */
  status?: (progress: Progress, today: string) => string | undefined;
}

/** Défi du jour : le score du jour s'il est déjà joué. */
export function dailyDone(progress: Progress, today: string): number | undefined {
  const daily = progress.daily;
  return daily?.day === today && daily.done ? daily.score : undefined;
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
    id: 'defi-du-jour',
    name: 'Défi du jour',
    description: '5 questions, les mêmes pour tout le monde',
    explanation: `5${NBSP}questions sur le métro, de plus en plus dures, les mêmes pour tout le monde aujourd’hui. Une seule partie par jour : compare ton résultat avec tes amis.`,
    level: 'Chaque jour',
    icon: (net) => <DailyIcon color={mostForked(net)?.color ?? 'currentColor'} />,
    status: (progress, today) => {
      const score = dailyDone(progress, today);
      return score === undefined
        ? undefined
        : `Fait${NBSP}: ${scoreLabel(score, games['defi-du-jour'].questionCount)} · nouveau défi demain`;
    },
  },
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
  {
    id: 'focus-ligne',
    name: 'Focus ligne',
    description: '10 questions sur ta ligne',
    explanation: `Terminus, ordre des stations, intrus et correspondances, sur la ligne de ton choix. 10${NBSP}questions.`,
    level: 'Moyen',
    // La pastille de « Ma ligne », sinon celle de la ligne la plus ramifiée.
    icon: (net, line) => {
      const shown = (line ? net.line(line) : undefined) ?? mostForked(net);
      return shown ? (
        <LinePill
          label={shown.label}
          color={shown.color}
          textColor={shown.textColor}
          size={30}
          mode={shown.mode}
        />
      ) : null;
    },
  },
  {
    id: 'quiz-express',
    name: 'Quiz express',
    description: 'Un peu de tout, en une minute',
    explanation: `Un peu de tout, sur toutes les lignes. Réponds au plus de questions possible en 60${NBSP}secondes.`,
    level: 'Mixte',
    icon: (net) => <ExpressIcon color={hubColors(net)[1]} />,
  },
  {
    id: 'la-ligne',
    name: 'La ligne',
    description: 'Cite toutes les stations',
    explanation: `Tape toutes les stations de la ligne de ton choix, sans propositions. Les petites fautes de frappe sont tolérées.`,
    level: 'Expert',
    // Le trait aux couleurs de « Ma ligne », sinon de la ligne la plus ramifiée.
    icon: (net, line) => (
      <LineIcon
        color={((line ? net.line(line) : undefined) ?? mostForked(net))?.color ?? 'currentColor'}
      />
    ),
  },
];

export function gameInfo(id: string): GameInfo | undefined {
  return gameList.find((g) => g.id === id);
}
