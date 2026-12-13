// Le contenu de public/data/network.json (docs/donnees.md, Modèle de données).
// Ces types sont partagés avec scripts/build-network.ts, qui génère le fichier.

export type Mode = 'metro' | 'rer' | 'tram';
export type Scope = 'base' | 'etendu';

export interface Network {
  /** Date de génération, ex. "2026-12-02". */
  version: string;
  sources: Source[];
  lines: Line[];
  stations: Station[];
}

export interface Source {
  id: string;
  licence: string;
  modifie: string;
}

export interface Line {
  /** Identifiant stable : "M7", "M3bis", "RA", "T3a". */
  id: string;
  mode: Mode;
  scope: Scope;
  /** Affiché dans la pastille : "7", "3bis", "A", "T3a". */
  label: string;
  color: string;
  textColor: string;
  idfmId: string;
  /** Stations distinctes, dans l'ordre de la première branche puis des suivantes. */
  stationIds: string[];
  /** Calculés, jamais repris de la source. */
  terminus: string[];
  /** Un chemin par paire de terminus, dans un sens de référence. */
  paths: string[][];
  /** Tronçons à sens unique. */
  oneWay?: { stationIds: string[]; towards: string }[];
  /** Anciens terminus (data/overrides/anciens-terminus.json) : leurres et anecdotes de Q1. */
  formerTerminus?: { stationId: string; until: number }[];
}

export interface Station {
  /** Slug stable : la progression des joueurs y est attachée. */
  id: string;
  name: string;
  /** Entrées acceptées, déjà normalisées. */
  aliases: string[];
  /** Lignes qui s'arrêtent ici (même zone de correspondance). */
  lineIds: string[];
  /** Stations reliées par un couloir. */
  walkLinks: string[];
  lat: number;
  lon: number;
  zdc: number;
}

/** Adresse du fichier servi avec l'appli. */
export const NETWORK_URL = '/data/network.json';

/** Accès rapide aux lignes et aux stations. */
export interface NetworkIndex {
  network: Network;
  /** Lignes dans l'ordre de network.json. */
  lines: Line[];
  stations: Station[];
  line(id: string): Line | undefined;
  station(id: string): Station | undefined;
  /** Lignes qui s'arrêtent à la station, dans l'ordre de network.json. */
  linesOf(stationId: string): Line[];
  /** Stations distinctes de la ligne, dans l'ordre de `stationIds`. */
  stationsOf(lineId: string): Station[];
}

/**
 * Vérifie que des données lues ont bien la forme d'un réseau. La vérification complète est
 * faite à la génération (scripts/check-network.ts) : ici on écarte seulement un fichier
 * tronqué ou une page HTML servie à la place du JSON.
 */
export function parseNetwork(data: unknown): Network {
  const net = data as Partial<Network> | null;
  if (
    typeof net !== 'object' ||
    net === null ||
    typeof net.version !== 'string' ||
    !Array.isArray(net.lines) ||
    !Array.isArray(net.stations) ||
    net.lines.length === 0 ||
    net.stations.length === 0
  ) {
    throw new Error('network.json est illisible ou incomplet.');
  }
  return net as Network;
}

export function indexNetwork(network: Network): NetworkIndex {
  const lineById = new Map(network.lines.map((l) => [l.id, l]));
  const stationById = new Map(network.stations.map((s) => [s.id, s]));
  const lineOrder = new Map(network.lines.map((l, i) => [l.id, i]));

  const linesOf = (stationId: string): Line[] =>
    (stationById.get(stationId)?.lineIds ?? [])
      .map((id) => lineById.get(id))
      .filter((l): l is Line => l !== undefined)
      .sort((a, b) => (lineOrder.get(a.id) ?? 0) - (lineOrder.get(b.id) ?? 0));

  const stationsOf = (lineId: string): Station[] =>
    (lineById.get(lineId)?.stationIds ?? [])
      .map((id) => stationById.get(id))
      .filter((s): s is Station => s !== undefined);

  return {
    network,
    lines: network.lines,
    stations: network.stations,
    line: (id) => lineById.get(id),
    station: (id) => stationById.get(id),
    linesOf,
    stationsOf,
  };
}

/**
 * Charge et indexe le réseau. Le téléchargement est fourni par l'appelant (`fetch` dans
 * l'appli, une fonction qui rend le réseau déjà lu dans les tests) : src/domain/ n'utilise pas le navigateur.
 */
export async function loadNetwork(
  download: (url: string) => Promise<unknown>,
): Promise<NetworkIndex> {
  return indexNetwork(parseNetwork(await download(NETWORK_URL)));
}
