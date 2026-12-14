// Le GTFS d'Île-de-France Mobilités : un zip de fichiers CSV, trop gros pour tenir en mémoire.
// On le lit ligne par ligne avec la commande `unzip`, présente sur macOS et Linux.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import type { Station } from '../src/domain/network.ts';
import { normalizeName, slugify } from './names.ts';

/** Découpe une ligne CSV, champs entre guillemets compris. */
export function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (line[i + 1] === '"') field += line[++i];
      else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      fields.push(field);
      field = '';
    } else field += char;
  }
  if (quoted) throw new Error(`Guillemet jamais refermé : ${line}`);
  return [...fields, field];
}

/**
 * Les enregistrements d'un fichier du GTFS. `only` écarte les lignes inutiles d'après leur
 * première colonne, sans les découper : stop_times.txt en compte des millions.
 */
export async function* readTable(
  zip: string,
  file: string,
  only?: { column: string; values: { has: (value: string) => boolean } },
): AsyncGenerator<Record<string, string>> {
  const unzip = spawn('unzip', ['-p', zip, file], { stdio: ['ignore', 'pipe', 'inherit'] });
  const closed = once(unzip, 'close');
  let header: string[] | undefined;
  for await (const line of createInterface({ input: unzip.stdout, crlfDelay: Infinity })) {
    if (!header) {
      header = parseCsvLine(line.replace(/^\uFEFF/, ''));
      if (only && header[0] !== only.column) {
        throw new Error(`${file} : la première colonne devrait être ${only.column}.`);
      }
      continue;
    }
    if (!line || (only && !only.values.has(line.slice(0, line.indexOf(','))))) continue;
    const fields = parseCsvLine(line);
    yield Object.fromEntries(header.map((name, i) => [name, fields[i] ?? '']));
  }
  const [code] = await closed;
  if (code !== 0) throw new Error(`unzip a échoué (code ${code}) sur ${file}.`);
}

/** Un arrêt de stops.txt (colonnes utilisées). */
export interface Stop {
  stop_id: string;
  stop_name: string;
  stop_lat: string;
  stop_lon: string;
  parent_station: string;
}

const MAX_DISTANCE = 300; // mètres

/** Distance en mètres, suffisante à l'échelle d'une ville. */
function distance(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const degree = 111_320;
  const x = (b.lon - a.lon) * degree * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(x, (b.lat - a.lat) * degree);
}

/**
 * La station d'un arrêt GTFS : par sa zone de correspondance (« IDFM:71264 » en parent),
 * sinon par le nom, à moins de 300 m. `zoneAliases` mène une zone fusionnée à sa station.
 */
export function findStation(
  stop: Stop,
  stations: Station[],
  zoneAliases: Map<number, number> = new Map(),
): Station | undefined {
  const own = Number((stop.parent_station || stop.stop_id).split(':').pop());
  const zone = zoneAliases.get(own) ?? own;
  const byZone = stations.find((station) => station.zdc === zone);
  if (byZone) return byZone;

  const name = slugify(normalizeName(stop.stop_name));
  const position = { lat: Number(stop.stop_lat), lon: Number(stop.stop_lon) };
  return stations.find(
    (station) =>
      (station.id === name || slugify(station.name) === name) &&
      distance(position, station) < MAX_DISTANCE,
  );
}
