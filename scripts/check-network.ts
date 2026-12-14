// Vérifie public/data/network.json : `npm run data:check` (docs/donnees.md, Vérifications).
// Lancé aussi à la fin de `npm run data:build` et par les tests. Échoue à la moindre erreur.
// Les vérités ci-dessous sont des faits connus sur le réseau, écrits ici exprès pour contrôler
// les données : le jeu, lui, ne lit que network.json.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import type { Line, Network, Station } from '../src/domain/network.ts';
import { normalize } from '../src/domain/normalize.ts';
import { INVISIBLE, normalizeName } from './names.ts';

const ROOT = new URL('../', import.meta.url);
const OVERRIDES = new URL('data/overrides/', ROOT);
const NETWORK = new URL('public/data/network.json', ROOT);

/** Taille maximale de network.json une fois compressé (gzip). */
export const MAX_GZIP_BYTES = 60 * 1024;
/** Distance maximale entre deux stations consécutives d'un chemin : le RER va plus loin. */
const MAX_STEP_KM: Record<Line['mode'], number> = { metro: 6, tram: 6, rer: 12 };

// --- Vérités sur le réseau (métro, au 2026-12-02 ; tableau de donnees.md) ---

const BASE_LINES = [
  'M1', 'M2', 'M3', 'M3bis', 'M4', 'M5', 'M6', 'M7',
  'M7bis', 'M8', 'M9', 'M10', 'M11', 'M12', 'M13', 'M14',
]; // prettier-ignore

/** Lignes ajoutées par « + RER et tram » (au 2026-12-14). */
const EXTENDED_LINES = [
  'RA', 'RB', 'RC', 'RD', 'RE', 'T1', 'T2', 'T3a', 'T3b', 'T4', 'T5', 'T6', 'T7',
  'T8', 'T9', 'T10', 'T11', 'T12', 'T13', 'T14',
]; // prettier-ignore

/** Nombre de stations par ligne dans `emplacement-des-gares-idf` (2026-10). */
const STATION_COUNTS: Record<string, number> = {
  M1: 25, M2: 25, M3: 25, M3bis: 4, M4: 29, M5: 22, M6: 28, M7: 38,
  M7bis: 8, M8: 38, M9: 37, M10: 23, M11: 19, M12: 31, M13: 32, M14: 21,
}; // prettier-ignore

const TERMINUS: Record<string, string[]> = {
  M3bis: ['gambetta', 'porte-des-lilas'],
  M4: ['porte-de-clignancourt', 'bagneux-lucie-aubrac'],
  M7: ['la-courneuve-8-mai-1945', 'villejuif-louis-aragon', 'mairie-d-ivry'],
  M11: ['chatelet', 'rosny-bois-perrier'],
  M13: ['chatillon-montrouge', 'saint-denis-universite', 'les-courtilles'],
  M14: ['saint-denis-pleyel', 'aeroport-d-orly'],
  RA: [
    'poissy', 'cergy-le-haut', 'saint-germain-en-laye', 'boissy-saint-leger',
    'marne-la-vallee-chessy',
  ], // prettier-ignore
  RB: ['aeroport-charles-de-gaulle-2-tgv', 'mitry-claye', 'robinson', 'saint-remy-les-chevreuse'],
  RE: ['nanterre-la-folie', 'chelles-gournay', 'tournan'],
  T3a: ['pont-du-garigliano', 'porte-de-vincennes'],
  T3b: ['porte-dauphine', 'porte-de-vincennes'],
};

/** Terminus d'une ligne qui ne sont pas tous connus ici. */
const SOME_TERMINUS: Record<string, string[]> = { M2: ['nation'], M6: ['nation'] };

/**
 * Lignes avec une fourche, et la dernière station commune à leurs deux premiers chemins.
 * Vérifié pour toutes les lignes du métro et du tram ; pour le RER, seulement celles citées.
 */
const FORKS: Record<string, string> = {
  M7: 'maison-blanche',
  M13: 'la-fourche',
  RC: 'bretigny',
  RE: 'noisy-le-sec',
  T4: 'gargan',
  T8: 'delaunay-belleville',
};

const STATION_LINES: Record<string, string[]> = {
  chatelet: ['M1', 'M4', 'M7', 'M11', 'M14'],
  republique: ['M3', 'M5', 'M8', 'M9', 'M11'],
  'montparnasse-bienvenue': ['M4', 'M6', 'M12', 'M13'],
  'saint-lazare': ['M3', 'M12', 'M13', 'M14'],
  nation: ['M1', 'M2', 'M6', 'M9', 'RA'],
  'chatelet-les-halles': ['RA', 'RB', 'RD'],
  'gare-du-nord': ['M4', 'M5', 'RB', 'RD'],
  'la-defense': ['M1', 'RA', 'RE', 'T2'],
  'aeroport-d-orly': ['M14', 'T7'],
};

const CROSSINGS: { lines: [string, string]; stations: string[] }[] = [
  { lines: ['M4', 'M12'], stations: ['marcadet-poissonniers', 'montparnasse-bienvenue'] },
];

/** Les seuls tronçons à sens unique (boucles de la 7bis et de la 10). */
const ONE_WAY: Record<string, { stationIds: string[]; towards: string }[]> = {
  M7bis: [
    { stationIds: ['place-des-fetes'], towards: 'pre-saint-gervais' },
    { stationIds: ['danube'], towards: 'louis-blanc' },
  ],
  M10: [
    {
      stationIds: ['eglise-d-auteuil', 'michel-ange-auteuil', 'porte-d-auteuil'],
      towards: 'boulogne-pont-de-saint-cloud',
    },
    {
      stationIds: ['michel-ange-molitor', 'chardon-lagache', 'mirabeau'],
      towards: 'gare-d-austerlitz',
    },
  ],
};

// --- Fichiers corrigés à la main ---

export interface Overrides {
  noms: Record<string, string>;
  alias: Record<string, string[]>;
  couloirs: [string, string][];
  anciensTerminus: Record<string, { station: string; jusqua: number }[]>;
  slugs: Record<string, string>;
}

function readJson<T>(url: URL): T {
  return JSON.parse(readFileSync(url, 'utf8')) as T;
}

export function loadOverrides(): Overrides {
  return {
    noms: readJson(new URL('noms.json', OVERRIDES)),
    alias: readJson(new URL('alias.json', OVERRIDES)),
    couloirs: readJson(new URL('couloirs.json', OVERRIDES)),
    anciensTerminus: readJson(new URL('anciens-terminus.json', OVERRIDES)),
    slugs: readJson(new URL('slugs.json', OVERRIDES)),
  };
}

// --- Outils ---

/** La dernière station commune à deux chemins d'une ligne à fourche, sinon undefined. */
export function forkStation(line: Line): string | undefined {
  if (line.paths.length < 2) return undefined;
  const [first, second] = line.paths;
  let i = 0;
  while (i < first.length && first[i] === second[i]) i++;
  return i > 0 ? first[i - 1] : undefined;
}

/** Distance à vol d'oiseau, en kilomètres. */
export function distanceKm(a: Station, b: Station): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Mêmes éléments, sans doublon d'un côté ni de l'autre. */
const sameSet = (a: string[], b: string[]) =>
  a.length === b.length &&
  new Set(a).size === a.length &&
  new Set(b).size === b.length &&
  b.every((x) => a.includes(x));
const list = (ids: string[]) => ids.join(', ') || 'aucune';
const sortedJson = (oneWay: { stationIds: string[]; towards: string }[] = []) =>
  JSON.stringify(oneWay.map((part) => JSON.stringify(part)).sort());

// --- Vérifications ---

export interface CheckOptions {
  /** Identifiants des stations de la version précédente (celle du dernier commit). */
  previousIds?: string[];
  /** Taille de network.json compressé, en octets. */
  gzipBytes?: number;
}

/** La liste des erreurs, vide si tout va bien. */
export function checkNetwork(
  network: Network,
  overrides: Overrides,
  options: CheckOptions = {},
): string[] {
  const errors: string[] = [];
  const fail = (message: string) => errors.push(message);
  const stationById = new Map(network.stations.map((station) => [station.id, station]));
  const lineById = new Map(network.lines.map((line) => [line.id, line]));

  if (!/^\d{4}-\d{2}-\d{2}$/.test(network.version)) fail(`Version illisible : ${network.version}`);
  if (network.sources.length === 0) fail('Aucune source citée.');

  // Identifiants uniques.
  if (stationById.size !== network.stations.length) fail('Deux stations ont le même identifiant.');
  if (lineById.size !== network.lines.length) fail('Deux lignes ont le même identifiant.');

  // Stations : au moins une ligne connue, noms propres.
  for (const station of network.stations) {
    if (station.lineIds.length === 0) fail(`${station.id} : aucune ligne.`);
    for (const lineId of station.lineIds) {
      if (!lineById.get(lineId)?.stationIds.includes(station.id)) {
        fail(`${station.id} : la ligne ${lineId} ne la dessert pas.`);
      }
    }
    if (station.name !== station.name.normalize('NFC')) fail(`${station.id} : nom hors NFC.`);
    if (INVISIBLE.test(station.name)) fail(`${station.id} : caractère invisible dans le nom.`);
    if (station.name.trim() !== station.name || station.name === '') {
      fail(`${station.id} : nom vide ou mal coupé.`);
    }
  }

  // Lignes : stations, terminus, chemins.
  for (const line of network.lines) {
    const own = network.stations.filter((s) => s.lineIds.includes(line.id)).map((s) => s.id);
    if (!sameSet(line.stationIds, own)) {
      fail(`${line.id} : stationIds ne correspond pas aux stations qui citent la ligne.`);
    }
    // Les chemins sont écrits dans le sens de référence : dans une boucle, les stations du
    // retour n'y figurent pas, elles sont dans oneWay.
    const inPaths = [...new Set(line.paths.flat())];
    const onReturn = (line.oneWay ?? []).flatMap((part) => part.stationIds);
    if (!sameSet(line.stationIds, [...new Set([...inPaths, ...onReturn])])) {
      fail(`${line.id} : chemins et sens unique ne couvrent pas exactement les stations.`);
    }
    if (line.terminus.length < 2) fail(`${line.id} : moins de 2 terminus.`);
    const ends = [...new Set(line.paths.flatMap((path) => [path[0], path.at(-1)!]))];
    if (!sameSet(line.terminus, ends)) {
      fail(`${line.id} : les terminus (${list(line.terminus)}) ne sont pas les bouts des chemins.`);
    }

    // Deux stations consécutives à moins de 6 km, 12 en RER (chemins et retours des boucles).
    for (const path of [...line.paths, ...(line.oneWay ?? []).map((part) => part.stationIds)]) {
      for (let i = 1; i < path.length; i++) {
        const [a, b] = [stationById.get(path[i - 1]), stationById.get(path[i])];
        if (!a || !b) continue;
        const km = distanceKm(a, b);
        if (km >= MAX_STEP_KM[line.mode])
          fail(`${line.id} : ${a.id} → ${b.id} fait ${km.toFixed(1)} km.`);
      }
    }

    // Chemins connexes.
    const next = new Map<string, Set<string>>();
    for (const path of line.paths) {
      for (let i = 1; i < path.length; i++) {
        for (const [a, b] of [
          [path[i - 1], path[i]],
          [path[i], path[i - 1]],
        ]) {
          next.set(a, (next.get(a) ?? new Set()).add(b));
        }
      }
    }
    const seen = new Set(line.paths[0]?.slice(0, 1));
    const queue = [...seen];
    while (queue.length > 0) {
      for (const id of next.get(queue.pop()!) ?? []) {
        if (seen.has(id)) continue;
        seen.add(id);
        queue.push(id);
      }
    }
    if (seen.size !== inPaths.length) fail(`${line.id} : les chemins ne sont pas connexes.`);

    // Sens unique : seulement dans une boucle connue, sur des stations de la ligne.
    for (const part of line.oneWay ?? []) {
      for (const id of [...part.stationIds, part.towards]) {
        if (!line.stationIds.includes(id)) fail(`${line.id} : sens unique sur ${id}, hors ligne.`);
      }
    }
  }

  // Alias : normalisés, et uniques sur tout le réseau, noms compris (donc aussi au sein
  // d'une ligne) : le jeu reconnaît une saisie parmi tout le périmètre.
  const owner = new Map<string, string>();
  for (const station of network.stations) {
    for (const alias of station.aliases) {
      if (normalize(alias) !== alias) fail(`${station.id} : alias non normalisé « ${alias} ».`);
    }
    for (const key of new Set([normalize(station.name), ...station.aliases])) {
      const other = owner.get(key);
      if (other) fail(`« ${key} » désigne ${other} et ${station.id}.`);
      owner.set(key, station.id);
    }
  }

  // Fichiers corrigés à la main : identifiants connus, et bien appliqués.
  const known = (file: string, id: string) => {
    if (!stationById.has(id)) fail(`${file} cite une station inconnue : ${id}`);
  };
  for (const [id, name] of Object.entries(overrides.noms)) {
    known('noms.json', id);
    const station = stationById.get(id);
    if (station && station.name !== normalizeName(name)) fail(`${id} : noms.json non appliqué.`);
  }
  for (const [id, aliases] of Object.entries(overrides.alias)) {
    known('alias.json', id);
    const station = stationById.get(id);
    for (const alias of aliases) {
      if (station && !station.aliases.includes(normalize(alias))) {
        fail(`${id} : l'alias « ${alias} » de alias.json manque.`);
      }
    }
  }
  for (const old of Object.keys(overrides.slugs)) {
    if (stationById.has(old)) fail(`slugs.json : ${old} existe encore dans le réseau.`);
  }
  for (const target of Object.values(overrides.slugs)) known('slugs.json', target);

  const expectedLinks = new Map<string, Set<string>>();
  for (const [a, b] of overrides.couloirs) {
    known('couloirs.json', a);
    known('couloirs.json', b);
    if (a === b) fail(`couloirs.json relie ${a} à elle-même.`);
    expectedLinks.set(a, (expectedLinks.get(a) ?? new Set()).add(b));
    expectedLinks.set(b, (expectedLinks.get(b) ?? new Set()).add(a));
  }
  for (const station of network.stations) {
    if (!sameSet(station.walkLinks, [...(expectedLinks.get(station.id) ?? [])])) {
      fail(`${station.id} : walkLinks ne correspond pas à couloirs.json.`);
    }
  }

  for (const [lineId, entries] of Object.entries(overrides.anciensTerminus)) {
    const line = lineById.get(lineId);
    if (!line) {
      fail(`anciens-terminus.json cite une ligne inconnue : ${lineId}`);
      continue;
    }
    for (const { station, jusqua } of entries) {
      known('anciens-terminus.json', station);
      if (!line.stationIds.includes(station))
        fail(`${lineId} : ${station} n'est plus sur la ligne.`);
      if (line.terminus.includes(station)) fail(`${lineId} : ${station} est encore un terminus.`);
      if (
        !Number.isInteger(jusqua) ||
        jusqua < 1900 ||
        jusqua > Number(network.version.slice(0, 4))
      )
        fail(`${lineId} : année illisible ${jusqua}.`);
    }
  }
  for (const line of network.lines) {
    const expected = (overrides.anciensTerminus[line.id] ?? []).map(
      ({ station, jusqua }) => `${station}:${jusqua}`,
    );
    const actual = (line.formerTerminus ?? []).map(
      ({ stationId, until }) => `${stationId}:${until}`,
    );
    if (!sameSet(actual, expected)) {
      fail(`${line.id} : formerTerminus ne correspond pas à anciens-terminus.json.`);
    }
  }

  // Slugs : aucun ne disparaît sans entrée dans slugs.json.
  for (const id of options.previousIds ?? []) {
    if (!stationById.has(id) && !overrides.slugs[id]) {
      fail(`La station ${id} a disparu : ajouter son nouveau slug dans slugs.json.`);
    }
  }

  // Vérités sur le réseau.
  const base = network.lines.filter((line) => line.scope === 'base').map((line) => line.id);
  if (!sameSet(base, BASE_LINES)) fail(`Lignes de base : ${list(base)}.`);
  for (const [lineId, count] of Object.entries(STATION_COUNTS)) {
    const actual = lineById.get(lineId)?.stationIds.length;
    if (actual !== count) fail(`${lineId} : ${actual ?? 0} stations au lieu de ${count}.`);
  }
  for (const [lineId, expected] of Object.entries(TERMINUS)) {
    const actual = lineById.get(lineId)?.terminus ?? [];
    if (!sameSet(actual, expected)) fail(`${lineId} : terminus ${list(actual)}.`);
  }
  for (const [lineId, expected] of Object.entries(SOME_TERMINUS)) {
    const actual = lineById.get(lineId)?.terminus ?? [];
    for (const id of expected)
      if (!actual.includes(id)) fail(`${lineId} : ${id} devrait être un terminus.`);
  }
  const extended = network.lines.filter((line) => line.scope === 'etendu').map((line) => line.id);
  if (!sameSet(extended, EXTENDED_LINES)) fail(`Lignes étendues : ${list(extended)}.`);
  for (const line of network.lines) {
    if (line.mode === 'rer' && !FORKS[line.id]) continue;
    const fork = forkStation(line);
    if (fork !== FORKS[line.id]) fail(`${line.id} : fourche après ${fork ?? 'aucune station'}.`);
  }
  for (const [stationId, expected] of Object.entries(STATION_LINES)) {
    const actual = stationById.get(stationId)?.lineIds ?? [];
    if (!sameSet(actual, expected)) fail(`${stationId} : lignes ${list(actual)}.`);
  }
  for (const {
    lines: [a, b],
    stations,
  } of CROSSINGS) {
    const second = new Set(lineById.get(b)?.stationIds);
    const shared = (lineById.get(a)?.stationIds ?? []).filter((id) => second.has(id));
    if (!sameSet(shared, stations)) fail(`${a} et ${b} se croisent à ${list(shared)}.`);
  }
  for (const line of network.lines) {
    if (sortedJson(line.oneWay) !== sortedJson(ONE_WAY[line.id])) {
      fail(`${line.id} : sens unique inattendu (${JSON.stringify(line.oneWay ?? [])}).`);
    }
  }

  if (options.gzipBytes !== undefined && options.gzipBytes >= MAX_GZIP_BYTES) {
    fail(`network.json fait ${Math.round(options.gzipBytes / 1024)} Ko compressé (maximum 60).`);
  }
  return errors;
}

/** Les identifiants des stations dans network.json au dernier commit, si git le connaît. */
export function committedStationIds(): string[] | undefined {
  try {
    const text = execFileSync('git', ['show', 'HEAD:public/data/network.json'], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return (JSON.parse(text) as Network).stations.map((station) => station.id);
  } catch {
    console.warn('Attention : version précédente introuvable dans git, slugs non comparés.');
    return undefined;
  }
}

/** Vérifie le fichier écrit sur le disque ; renvoie les erreurs. */
export function checkNetworkFile(): string[] {
  const text = readFileSync(NETWORK, 'utf8');
  return checkNetwork(JSON.parse(text) as Network, loadOverrides(), {
    previousIds: committedStationIds(),
    gzipBytes: gzipSync(text).length,
  });
}

if (import.meta.main) {
  const errors = checkNetworkFile();
  if (errors.length > 0) {
    console.error(`network.json : ${errors.length} erreur(s)`);
    for (const error of errors) console.error(`- ${error}`);
    process.exit(1);
  }
  console.log('network.json : toutes les vérifications passent.');
}
