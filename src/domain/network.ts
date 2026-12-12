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
