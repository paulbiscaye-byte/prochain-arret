// Étape 6 du build : les alias des stations (docs/jeux.md, 5. La ligne, Alias).
import type { Station } from '../src/domain/network.ts';
import { normalize } from '../src/domain/normalize.ts';

/** Longueur minimale d'une partie de nom, une fois normalisée, pour devenir un alias. */
const MIN_PART_LENGTH = 6;

/** Les parties d'un nom composé, normalisées : « Villejuif – Louis Aragon » → villejuif, louis aragon. */
export function nameParts(name: string): string[] {
  const parts = name.split(' – ');
  return parts.length < 2 ? [] : parts.map(normalize);
}

/** Vrai si `words` figure, en mots entiers, dans le nom normalisé `name`. */
const containsWords = (name: string, words: string) => ` ${name} `.includes(` ${words} `);

/**
 * Remplit `aliases` : chaque partie d'un nom composé d'au moins 6 caractères, si aucune autre
 * station du réseau ne la contient dans son nom (« auteuil » est écarté à cause de Porte
 * d'Auteuil et d'Église d'Auteuil), puis les alias manuels. Le jeu reconnaît une saisie parmi
 * tout le périmètre : un alias ne doit donc désigner qu'une station, toutes lignes confondues.
 */
export function addAliases(stations: Station[], manual: Record<string, string[]>): void {
  const names = stations.map((station) => ({ id: station.id, name: normalize(station.name) }));

  for (const station of stations) {
    const own = normalize(station.name);
    const parts = nameParts(station.name).filter(
      (part) =>
        part.length >= MIN_PART_LENGTH &&
        part !== own &&
        names.every(({ id, name }) => id === station.id || !containsWords(name, part)),
    );
    const extra = (manual[station.id] ?? []).map(normalize);
    station.aliases = [...new Set([...parts, ...extra])].filter((alias) => alias !== own);
  }

  for (const id of Object.keys(manual)) {
    if (!stations.some((station) => station.id === id)) {
      throw new Error(`alias.json cite une station inconnue : ${id}`);
    }
  }
}
