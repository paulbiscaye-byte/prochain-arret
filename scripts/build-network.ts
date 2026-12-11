// Génère public/data/network.json : `npm run data:build`, avec `-- --refresh` pour retélécharger.
// Les étapes et les pièges des données sont décrits dans docs/donnees.md.
// Pour l'instant : téléchargement, lignes et stations. L'ordre des stations arrive en T1.2.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import type { Line, Mode, Network, Scope, Source, Station } from '../src/domain/network.ts';
import { INVISIBLE, normalizeName, slugify } from './names.ts';

const API = 'https://data.iledefrance-mobilites.fr/api/explore/v2.1/catalog/datasets';
const ROOT = new URL('../', import.meta.url);
const RAW = new URL('data/raw/', ROOT);
const OVERRIDES = new URL('data/overrides/', ROOT);
const OUTPUT_DIR = new URL('public/data/', ROOT);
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

/** Lit data/raw/<file>, en le téléchargeant d'abord s'il manque ou avec --refresh. */
async function cached<T>(file: string, url: string): Promise<T> {
  const path = new URL(file, RAW);
  if (REFRESH || !existsSync(path)) {
    console.log(`Téléchargement : ${url}`);
    const response = await fetch(url, { signal: AbortSignal.timeout(180_000) });
    if (!response.ok) throw new Error(`Réponse ${response.status} pour ${url}`);
    const body = await response.text();
    JSON.parse(body); // une réponse illisible ne doit pas entrer dans le cache
    mkdirSync(RAW, { recursive: true });
    const partial = new URL(`${file}.part`, RAW);
    writeFileSync(partial, body);
    renameSync(partial, path);
  }
  return readJson<T>(path);
}

async function loadDataset<T>(id: string): Promise<{ records: T[]; source: Source }> {
  const records = await cached<T[]>(`${id}.json`, `${API}/${id}/exports/json`);
  const { metas } = await cached<DatasetMeta>(`${id}.meta.json`, `${API}/${id}`);
  const { license, modified } = metas.default;
  return { records, source: { id, licence: license, modifie: modified.slice(0, 10) } };
}

function hexColor(value: string, line: string): string {
  if (!/^[0-9a-f]{6}$/i.test(value)) throw new Error(`Couleur illisible pour ${line} : ${value}`);
  return `#${value.toLowerCase()}`;
}

/** Étape 2 : les lignes retenues par config.json, sans leurs stations. */
function buildLines(records: ReferentialLine[], config: Config): Line[] {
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
      if (!open || config.lignesExclues.includes(label)) continue;

      kept.push({
        id: `${ID_PREFIX[mode]}${label}`,
        mode,
        scope,
        label,
        color: hexColor(record.colourweb_hexa, label),
        textColor: hexColor(record.textcolourweb_hexa, label),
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

function average(values: number[]): number {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.round(mean * 1e5) / 1e5; // précision d'environ un mètre
}

/** Étape 3 : une zone de correspondance = une station. */
function buildStations(
  records: StationRecord[],
  lines: Line[],
  names: Record<string, string>,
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

  const stations = new Map<string, Station>();
  for (const [zdc, rows] of zones) {
    const sourceName = pickName(
      rows.map(({ record, line }) => ({
        name: normalizeName(record.nom_gares),
        rank: MODES.findIndex(({ mode }) => mode === line.mode),
      })),
    );
    // L'identifiant vient du nom d'origine : changer noms.json ne le change pas.
    const id = slugify(sourceName);
    const other = stations.get(id);
    if (other) {
      throw new Error(`Deux zones (${other.zdc} et ${zdc}) donnent l'identifiant « ${id} ».`);
    }

    const stationLines = new Set(rows.map(({ line }) => line));
    stations.set(id, {
      id,
      name: normalizeName(names[id] ?? sourceName),
      aliases: [],
      lineIds: lines.filter((line) => stationLines.has(line)).map((line) => line.id),
      walkLinks: [],
      lat: average(rows.map(({ record }) => record.geo_point_2d.lat)),
      lon: average(rows.map(({ record }) => record.geo_point_2d.lon)),
      zdc,
    });
  }

  for (const id of Object.keys(names)) {
    if (!stations.has(id)) throw new Error(`noms.json cite une station inconnue : ${id}`);
  }
  return [...stations.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
}

async function main(): Promise<void> {
  const config = readJson<Config>(new URL('config.json', OVERRIDES));
  const names = readJson<Record<string, string>>(new URL('noms.json', OVERRIDES));

  const referential = await loadDataset<ReferentialLine>('referentiel-des-lignes');
  const places = await loadDataset<StationRecord>('emplacement-des-gares-idf');

  const lines = buildLines(referential.records, config);
  const stations = buildStations(places.records, lines, names);
  for (const line of lines) {
    line.stationIds = stations.filter((s) => s.lineIds.includes(line.id)).map((s) => s.id);
    if (line.stationIds.length === 0) throw new Error(`Aucune station pour la ligne ${line.id}.`);
  }
  for (const { name } of stations) {
    if (INVISIBLE.test(name)) throw new Error(`Caractère invisible dans « ${name} ».`);
  }

  const network: Network = {
    version: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(new Date()),
    sources: [referential.source, places.source],
    lines,
    stations,
  };
  mkdirSync(OUTPUT_DIR, { recursive: true });
  writeFileSync(new URL('network.json', OUTPUT_DIR), `${JSON.stringify(network)}\n`);

  console.log(`network.json : ${lines.length} lignes, ${stations.length} stations`);
  console.log(lines.map((line) => `${line.label} : ${line.stationIds.length}`).join(' · '));
}

await main();
