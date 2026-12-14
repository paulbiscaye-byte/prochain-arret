// Génère public/data/network.json : `npm run data:build`, avec `-- --refresh` pour retélécharger.
// Les étapes et les pièges des données sont décrits dans docs/donnees.md.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Line, Mode, Network, Scope, Source, Station } from '../src/domain/network.ts';
import { gzipSync } from 'node:zlib';
import { addAliases } from './aliases.ts';
import { checkNetworkFile, loadOverrides, type Overrides } from './check-network.ts';
import { findStation, readTable, type Stop } from './gtfs.ts';
import { normalizeName, slugify } from './names.ts';
import { buildReport } from './report.ts';
import { orderLine } from './order.ts';
import { pillTextColor } from './colors.ts';

const API = 'https://data.iledefrance-mobilites.fr/api/explore/v2.1/catalog/datasets';
const GTFS = 'offre-horaires-tc-gtfs-idfm';
// L'API du portail ne sert pas le zip : c'est le lien public donné par transport.data.gouv.fr.
const GTFS_URL = 'https://eu.ftp.opendatasoft.com/stif/GTFS/IDFM-gtfs.zip';
const ROOT = new URL('../', import.meta.url);
const RAW = new URL('data/raw/', ROOT);
const OVERRIDES = new URL('data/overrides/', ROOT);
const OUTPUT_DIR = new URL('public/data/', ROOT);
const REPORT = new URL('data/rapport.md', ROOT);
const REFRESH = process.argv.includes('--refresh');

interface Config {
  modes: Partial<Record<Mode, Scope>>;
  inclureProchainementActives: boolean;
  lignesForcees: string[];
  lignesExclues: string[];
}

/** Une ligne du jeu de données `referentiel-des-lignes` (champs utilisés). */
interface ReferentialLine {
  id_line: string;
  shortname_line: string;
  transportmode: string;
  transportsubmode: string | null;
  colourweb_hexa: string;
  textcolourweb_hexa: string;
  status: string;
}

/** Une ligne de `emplacement-des-gares-idf` : un couple station × ligne (champs utilisés). */
interface StationRecord {
  id_ref_zdc: number;
  nom_gares: string;
  idrefligc: string;
  geo_point_2d: { lat: number; lon: number };
}

interface DatasetMeta {
  metas: { default: { license: string; modified: string } };
}

// L'ordre des modes compte : il trie les lignes et choisit le nom d'une station partagée.
const MODES: { mode: Mode; matches: (line: ReferentialLine) => boolean }[] = [
  { mode: 'metro', matches: (line) => line.transportmode === 'metro' },
  { mode: 'rer', matches: (l) => l.transportmode === 'rail' && l.transportsubmode === 'local' },
  { mode: 'tram', matches: (line) => line.transportmode === 'tram' },
];
const ID_PREFIX: Record<Mode, string> = { metro: 'M', rer: 'R', tram: '' };

const frenchOrder = new Intl.Collator('fr', { numeric: true });

function readJson<T>(url: URL): T {
  return JSON.parse(readFileSync(url, 'utf8')) as T;
}

/**
 * Le chemin de data/raw/<file>, téléchargé d'abord s'il manque ou avec --refresh.
 * `check` refuse une réponse illisible avant qu'elle n'entre dans le cache.
 */
async function cached(file: string, url: string, check: (path: URL) => void): Promise<URL> {
  const path = new URL(file, RAW);
  if (REFRESH || !existsSync(path)) {
    console.log(`Téléchargement : ${url}`);
    const response = await fetch(url, { signal: AbortSignal.timeout(600_000) });
    if (!response.ok || !response.body) throw new Error(`Réponse ${response.status} pour ${url}`);
    mkdirSync(RAW, { recursive: true });
    const partial = new URL(`${file}.part`, RAW);
    await writeFile(partial, response.body);
    check(partial);
    renameSync(partial, path);
  }
  return path;
}

async function cachedJson<T>(file: string, url: string): Promise<T> {
  return readJson<T>(await cached(file, url, (path) => readJson(path)));
}

/** La fiche d'un jeu de données : licence et date de mise à jour. */
async function loadSource(id: string): Promise<Source> {
  const { metas } = await cachedJson<DatasetMeta>(`${id}.meta.json`, `${API}/${id}`);
  const { license, modified } = metas.default;
  return { id, licence: license, modifie: modified.slice(0, 10) };
}

async function loadDataset<T>(id: string): Promise<{ records: T[]; source: Source }> {
  const records = await cachedJson<T[]>(`${id}.json`, `${API}/${id}/exports/json`);
  return { records, source: await loadSource(id) };
}

async function loadGtfs(): Promise<{ zip: string; source: Source }> {
  // `unzip -l` échoue sur un zip tronqué : la liste des fichiers est à la fin.
  const path = await cached(`${GTFS}.zip`, GTFS_URL, (partial) => {
    execFileSync('unzip', ['-l', fileURLToPath(partial)], { stdio: 'ignore' });
  });
  return { zip: fileURLToPath(path), source: await loadSource(GTFS) };
}

function hexColor(value: string, line: string): string {
  if (!/^[0-9a-f]{6}$/i.test(value)) throw new Error(`Couleur illisible pour ${line} : ${value}`);
  return `#${value.toLowerCase()}`;
}

/** Étape 2 : les lignes retenues par config.json, sans leurs stations. */
function buildLines(records: ReferentialLine[], config: Config, warnings: string[]): Line[] {
  const knownLabels = new Set<string>();
  const lines = MODES.flatMap(({ mode, matches }) => {
    const scope = config.modes[mode];
    if (!scope) return [];

    const kept: Line[] = [];
    for (const record of records.filter(matches)) {
      // Le référentiel note « 3B » ce qu'on affiche « 3bis ».
      const label =
        mode === 'metro' ? record.shortname_line.replace(/B$/, 'bis') : record.shortname_line;
      knownLabels.add(label);

      const open =
        record.status === 'active' ||
        (config.inclureProchainementActives && record.status === 'prochainement active') ||
        config.lignesForcees.includes(label);
      if (!open && record.status === 'prochainement active') {
        warnings.push(`Ligne ${label} : « prochainement active », pas encore incluse.`);
      }
      if (!open || config.lignesExclues.includes(label)) continue;

      kept.push({
        id: `${ID_PREFIX[mode]}${label}`,
        mode,
        scope,
        label,
        color: hexColor(record.colourweb_hexa, label),
        textColor: pillTextColor(
          hexColor(record.colourweb_hexa, label),
          hexColor(record.textcolourweb_hexa, label),
          mode === 'rer' ? `RER ${label}` : mode === 'tram' ? `Tram ${label}` : `Ligne ${label}`,
          warnings,
        ),
        idfmId: record.id_line,
        stationIds: [],
        terminus: [],
        paths: [],
      });
    }
    return kept.sort((a, b) => frenchOrder.compare(a.label, b.label));
  });

  for (const label of [...config.lignesForcees, ...config.lignesExclues]) {
    if (!knownLabels.has(label)) throw new Error(`config.json cite une ligne inconnue : ${label}`);
  }
  return lines;
}

/** Le nom le plus fréquent parmi les lignes du premier mode présent (métro avant RER et tram). */
function pickName(rows: { name: string; rank: number }[]): string {
  const bestRank = Math.min(...rows.map((row) => row.rank));
  const counts = new Map<string, number>();
  for (const { name, rank } of rows) {
    if (rank === bestRank) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || frenchOrder.compare(a[0], b[0]))[0][0];
}

const MERGE_DISTANCE = 500; // mètres

/** Distance en mètres, suffisante à l'échelle de la région. */
function distanceMeters(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const degree = 111_320;
  const x = (b.lon - a.lon) * degree * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(x, (b.lat - a.lat) * degree);
}

function average(values: number[]): number {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.round(mean * 1e5) / 1e5; // précision d'environ un mètre
}

/** Étape 3 : une zone de correspondance = une station. */
function buildStations(
  records: StationRecord[],
  lines: Line[],
  names: Record<string, string>,
  homonyms: Record<string, string>,
  zoneAliases: Map<number, number>,
): Station[] {
  const lineByIdfmId = new Map(lines.map((line) => [line.idfmId, line]));
  const zones = new Map<number, { record: StationRecord; line: Line }[]>();
  for (const record of records) {
    const line = lineByIdfmId.get(record.idrefligc);
    if (!line) continue;
    const zone = zones.get(record.id_ref_zdc) ?? [];
    zone.push({ record, line });
    zones.set(record.id_ref_zdc, zone);
  }

  // Le nom de chaque zone ; homonymes.json départage deux gares lointaines au même nom.
  const named = [...zones].map(([zdc, rows]) => {
    const sourceName =
      homonyms[String(zdc)] ??
      pickName(
        rows.map(({ record, line }) => ({
          name: normalizeName(record.nom_gares),
          rank: MODES.findIndex(({ mode }) => mode === line.mode),
        })),
      );
    return { zdc, rows, sourceName, id: slugify(sourceName) };
  });

  // Deux zones au même nom, à moins de 500 m l'une de l'autre, forment une seule station
  // (Aéroport d'Orly : ligne 14 et T7). Plus loin, ce sont deux gares : il faut homonymes.json.
  const groups = new Map<string, typeof named>();
  for (const zone of named) groups.set(zone.id, [...(groups.get(zone.id) ?? []), zone]);

  const stations: Station[] = [];
  for (const [id, group] of groups) {
    const rows = group.flatMap((zone) => zone.rows);
    // La position vient des quais du premier mode (le métro, s'il y passe) : ajouter le RER
    // et le tram ne déplace aucune station du métro.
    const modeRank = ({ line }: (typeof rows)[number]) =>
      MODES.findIndex(({ mode }) => mode === line.mode);
    const firstRank = Math.min(...rows.map(modeRank));
    const points = rows
      .filter((row) => modeRank(row) === firstRank)
      .map(({ record }) => record.geo_point_2d);
    const centers = group.map(({ rows: zoneRows }) => ({
      lat: average(zoneRows.map(({ record }) => record.geo_point_2d.lat)),
      lon: average(zoneRows.map(({ record }) => record.geo_point_2d.lon)),
    }));
    if (centers.some((a) => centers.some((b) => distanceMeters(a, b) > MERGE_DISTANCE))) {
      throw new Error(
        `Deux zones lointaines (${group.map((z) => z.zdc).join(' et ')}) donnent ` +
          `l'identifiant « ${id} » : les départager dans homonymes.json.`,
      );
    }
    // La zone de référence est celle du premier mode (le métro, s'il y passe).
    const rank = (zone: (typeof named)[number]) =>
      Math.min(...zone.rows.map(({ line }) => MODES.findIndex(({ mode }) => mode === line.mode)));
    const [main, ...others] = group.toSorted((a, b) => rank(a) - rank(b) || a.zdc - b.zdc);
    for (const other of others) zoneAliases.set(other.zdc, main.zdc);

    const stationLines = new Set(rows.map(({ line }) => line));
    stations.push({
      id,
      name: normalizeName(names[id] ?? main.sourceName),
      aliases: [],
      lineIds: lines.filter((line) => stationLines.has(line)).map((line) => line.id),
      walkLinks: [],
      lat: average(points.map((point) => point.lat)),
      lon: average(points.map((point) => point.lon)),
      zdc: main.zdc,
    });
  }

  for (const id of Object.keys(names)) {
    if (!groups.has(id)) throw new Error(`noms.json cite une station inconnue : ${id}`);
  }
  for (const zdc of Object.keys(homonyms)) {
    if (!zones.has(Number(zdc))) throw new Error(`homonymes.json cite une zone inconnue : ${zdc}`);
  }
  return stations.sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** Étape 4 : ordre des stations, terminus et embranchements, d'après les trajets du GTFS. */
async function orderLines(
  zip: string,
  lines: Line[],
  stations: Station[],
  zoneAliases: Map<number, number>,
  warnings: string[],
): Promise<void> {
  const lineByRoute = new Map(lines.map((line) => [`IDFM:${line.idfmId}`, line]));
  const trips = new Map<string, { line: Line; stops: { rank: number; id: string }[] }>();
  for await (const trip of readTable(zip, 'trips.txt')) {
    const line = lineByRoute.get(trip.route_id);
    if (line) trips.set(trip.trip_id, { line, stops: [] });
  }

  const stopIds = new Set<string>();
  const onlyOurTrips = { column: 'trip_id', values: trips };
  for await (const time of readTable(zip, 'stop_times.txt', onlyOurTrips)) {
    trips.get(time.trip_id)?.stops.push({ rank: Number(time.stop_sequence), id: time.stop_id });
    stopIds.add(time.stop_id);
  }

  // Au RER et au tram, un arrêt sans station, ou d'une autre ligne, vient d'un trajet dévié
  // (des RER E passent par Vaires – Torcy) : ce trajet est écarté, avec un avertissement.
  // Au métro, c'est une erreur : une station manque peut-être aux données.
  const stationByStop = new Map<string, string>();
  const unmatched = new Map<string, string>();
  for await (const row of readTable(zip, 'stops.txt')) {
    if (!stopIds.has(row.stop_id)) continue;
    const stop = row as unknown as Stop;
    const station = findStation(stop, stations, zoneAliases);
    if (station) stationByStop.set(stop.stop_id, station.id);
    else unmatched.set(stop.stop_id, normalizeName(stop.stop_name));
  }

  const sequences = new Map<Line, string[][]>(lines.map((line) => [line, []]));
  const dropped = new Map<Line, { count: number; stops: Set<string> }>();
  for (const { line, stops } of trips.values()) {
    const own = new Set(line.stationIds);
    const sorted = stops.sort((a, b) => a.rank - b.rank);
    const strange = sorted.filter(({ id }) => !own.has(stationByStop.get(id) ?? ''));
    if (strange.length > 0) {
      if (line.mode === 'metro') {
        const names = strange.map(
          ({ id }) => `${id} « ${unmatched.get(id) ?? stationByStop.get(id)} »`,
        );
        throw new Error(
          `Ligne ${line.label} : arrêts du GTFS hors de la ligne : ${names.join(', ')}`,
        );
      }
      const entry = dropped.get(line) ?? { count: 0, stops: new Set() };
      entry.count++;
      for (const { id } of strange)
        entry.stops.add(unmatched.get(id) ?? stationByStop.get(id) ?? id);
      dropped.set(line, entry);
      continue;
    }
    sequences.get(line)?.push(sorted.map(({ id }) => stationByStop.get(id)!));
  }
  for (const [line, { count, stops }] of dropped) {
    warnings.push(
      `Ligne ${line.label} : ${count} trajet(s) écarté(s), arrêts hors de la ligne : ` +
        `${[...stops].sort(frenchOrder.compare).join(', ')}.`,
    );
  }

  const stationById = new Map(stations.map((station) => [station.id, station]));
  for (const line of lines) {
    const { stationIds, terminus, paths, oneWay } = orderLine(
      sequences.get(line) ?? [],
      (id) => stationById.get(id)!,
      { express: line.mode === 'rer' },
    );
    // Les trajets doivent desservir exactement les stations de la ligne.
    const expected = new Set(line.stationIds);
    const missing = line.stationIds.filter((id) => !stationIds.includes(id));
    const extra = stationIds.filter((id) => !expected.has(id));
    if (missing.length > 0 || extra.length > 0) {
      throw new Error(
        `Ligne ${line.id} : stations absentes des trajets (${missing.join(', ') || 'aucune'}), ` +
          `en trop (${extra.join(', ') || 'aucune'}).`,
      );
    }
    Object.assign(line, { stationIds, terminus, paths });
    if (oneWay.length > 0) line.oneWay = oneWay;
  }
}

/** Étape 5 : les couloirs, dans les deux sens. */
function addWalkLinks(stations: Station[], couloirs: Overrides['couloirs']): void {
  const stationById = new Map(stations.map((station) => [station.id, station]));
  for (const [a, b] of couloirs) {
    const [first, second] = [stationById.get(a), stationById.get(b)];
    if (!first || !second)
      throw new Error(`couloirs.json cite une station inconnue : ${a} ou ${b}`);
    first.walkLinks.push(b);
    second.walkLinks.push(a);
  }
  for (const station of stations) station.walkLinks.sort();
}

/** Les anciens terminus de anciens-terminus.json, rangés dans leur ligne. */
function addFormerTerminus(lines: Line[], entries: Overrides['anciensTerminus']): void {
  for (const line of lines) {
    const former = entries[line.id];
    if (former)
      line.formerTerminus = former.map(({ station, jusqua }) => ({
        stationId: station,
        until: jusqua,
      }));
  }
}

async function main(): Promise<void> {
  const config = readJson<Config>(new URL('config.json', OVERRIDES));
  const overrides = loadOverrides();
  const warnings: string[] = [];

  const referential = await loadDataset<ReferentialLine>('referentiel-des-lignes');
  const places = await loadDataset<StationRecord>('emplacement-des-gares-idf');
  const gtfs = await loadGtfs();

  const lines = buildLines(referential.records, config, warnings);
  // Zone fusionnée → zone de sa station, pour rattacher les arrêts du GTFS.
  const zoneAliases = new Map<number, number>();
  const homonyms = readJson<Record<string, string>>(new URL('homonymes.json', OVERRIDES));
  const stations = buildStations(places.records, lines, overrides.noms, homonyms, zoneAliases);
  for (const line of lines) {
    line.stationIds = stations.filter((s) => s.lineIds.includes(line.id)).map((s) => s.id);
    if (line.stationIds.length === 0) throw new Error(`Aucune station pour la ligne ${line.id}.`);
  }
  await orderLines(gtfs.zip, lines, stations, zoneAliases, warnings);
  addWalkLinks(stations, overrides.couloirs);
  addAliases(stations, overrides.alias);
  addFormerTerminus(lines, overrides.anciensTerminus);

  const network: Network = {
    version: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(new Date()),
    sources: [referential.source, places.source, gtfs.source],
    lines,
    stations,
  };
  mkdirSync(OUTPUT_DIR, { recursive: true });
  const text = `${JSON.stringify(network)}\n`;
  writeFileSync(new URL('network.json', OUTPUT_DIR), text);
  writeFileSync(REPORT, buildReport(network, gzipSync(text).length, warnings));

  console.log(`network.json : ${lines.length} lignes, ${stations.length} stations`);
  const nameById = new Map(stations.map((station) => [station.id, station.name]));
  for (const line of lines) {
    const ends = line.terminus.map((id) => nameById.get(id)).join(', ');
    const loop = line.oneWay ? ' · sens unique' : '';
    console.log(`${line.label.padStart(4)} : ${line.stationIds.length} stations · ${ends}${loop}`);
  }
  for (const warning of warnings) console.warn(`Attention : ${warning}`);
  console.log('Rapport : data/rapport.md');

  // data:check, sur le fichier qu'on vient d'écrire.
  const errors = checkNetworkFile();
  if (errors.length > 0) {
    for (const error of errors) console.error(`- ${error}`);
    throw new Error(`network.json : ${errors.length} erreur(s) de vérification.`);
  }
  console.log('Vérifications : tout passe.');
}

await main();
