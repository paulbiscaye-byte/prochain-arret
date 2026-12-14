// Étape 7 du build : data/rapport.md, le résumé lisible de network.json, à relire à chaque mise à jour.
import type { Network } from '../src/domain/network.ts';
import { forkStation } from './check-network.ts';

export function buildReport(network: Network, gzipBytes: number, warnings: string[]): string {
  const name = new Map(network.stations.map((station) => [station.id, station.name]));
  const names = (ids: string[]) => ids.map((id) => name.get(id) ?? id).join(', ');
  const out: string[] = [];

  out.push('# Rapport des données', '');
  out.push('Généré par `npm run data:build` : ne pas modifier à la main.', '');
  out.push(`- Version : ${network.version}`);
  out.push(`- ${network.lines.length} lignes, ${network.stations.length} stations`);
  out.push(`- Taille compressée (gzip) : ${(gzipBytes / 1024).toFixed(1).replace('.', ',')} Ko`);
  for (const source of network.sources) {
    out.push(`- Source \`${source.id}\` : ${source.licence}, mise à jour le ${source.modifie}`);
  }

  out.push('', '## Lignes', '');
  out.push('| Ligne | Stations | Terminus | Fourche après | Sens unique |');
  out.push('|---|---|---|---|---|');
  for (const line of network.lines) {
    const fork = forkStation(line);
    const oneWay = (line.oneWay ?? [])
      .map((part) => `${names(part.stationIds)} (vers ${name.get(part.towards)})`)
      .join(' ; ');
    // Au RER, les chemins n'ont pas tous un bout commun : la fourche des deux premiers ne dit
    // rien des autres branches, qu'on lit dans « Ordre des stations ».
    const branches =
      line.mode === 'rer'
        ? `${line.paths.length} chemins, voir plus bas`
        : fork
          ? name.get(fork)
          : '';
    out.push(
      `| ${line.label} | ${line.stationIds.length} | ${names(line.terminus)} | ` +
        `${branches} | ${oneWay} |`,
    );
  }

  out.push('', '## Ordre des stations', '');
  for (const line of network.lines) {
    out.push(`- **${line.label}**`);
    for (const path of line.paths) out.push(`  - ${names(path)}`);
  }

  out.push('', '## Couloirs', '');
  const links = network.stations.flatMap((station) =>
    station.walkLinks.filter((other) => station.id < other).map((other) => [station.id, other]),
  );
  if (links.length === 0) out.push('Aucun.');
  for (const [a, b] of links) out.push(`- ${name.get(a)} ↔ ${name.get(b)}`);

  out.push('', '## Anciens terminus', '');
  for (const line of network.lines) {
    for (const { stationId, until } of line.formerTerminus ?? []) {
      out.push(`- ${line.label} : ${name.get(stationId)}, jusqu’en ${until}`);
    }
  }

  out.push('', '## Alias', '');
  const byName = new Intl.Collator('fr');
  const withAliases = network.stations
    .filter((station) => station.aliases.length > 0)
    .sort((a, b) => byName.compare(a.name, b.name));
  out.push(`${withAliases.length} stations ont au moins un alias.`, '');
  for (const station of withAliases) {
    out.push(`- ${station.name} : ${station.aliases.map((alias) => `« ${alias} »`).join(', ')}`);
  }

  out.push('', '## Avertissements', '');
  if (warnings.length === 0) out.push('Aucun.');
  for (const warning of warnings) out.push(`- ${warning}`);
  return `${out.join('\n')}\n`;
}
