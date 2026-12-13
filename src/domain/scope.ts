// Périmètre du réseau (docs/jeux.md, Périmètre du réseau) : avec « Métro », tout ce qui
// n'est pas du métro est ignoré. Une station ne compte que ses lignes du périmètre, et les
// couloirs vers une station hors périmètre disparaissent.

import { indexNetwork, type Network, type NetworkIndex, type Scope } from './network';

export interface ScopedNetwork extends NetworkIndex {
  scope: Scope;
}

/** `base` : les lignes marquées `base` (le métro). `etendu` : toutes les lignes. */
export function scopeNetwork(network: Network, scope: Scope): ScopedNetwork {
  const lines = network.lines.filter((l) => scope === 'etendu' || l.scope === 'base');
  const lineIds = new Set(lines.map((l) => l.id));

  const kept = network.stations
    .map((s) => ({ ...s, lineIds: s.lineIds.filter((id) => lineIds.has(id)) }))
    .filter((s) => s.lineIds.length > 0);
  const stationIds = new Set(kept.map((s) => s.id));
  const stations = kept.map((s) => ({
    ...s,
    walkLinks: s.walkLinks.filter((id) => stationIds.has(id)),
  }));

  return { ...indexNetwork({ ...network, lines, stations }), scope };
}

/** Vrai si les données contiennent autre chose que le métro (RER, tram : phase 5). */
export function hasExtendedLines(network: Network): boolean {
  return network.lines.some((l) => l.scope !== 'base');
}
