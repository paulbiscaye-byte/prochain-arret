// Le choix « + RER et tram » : les données du RER et du tram sont là depuis T5.1, mais les
// écrans ne savent pas encore les montrer (pastilles, sections de la grille, plans à plus de
// deux branches). T5.2 passe EXTENDED_SCREENS_READY à vrai (docs/roadmap.md).
import { hasExtendedLines } from '../domain/scope';
import type { Network } from '../domain/network';

const EXTENDED_SCREENS_READY = false;

/** Vrai si le joueur peut choisir « + RER et tram ». */
export function canChooseExtended(network: Network): boolean {
  return EXTENDED_SCREENS_READY && hasExtendedLines(network);
}
