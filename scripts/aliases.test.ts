import { describe, expect, it } from 'vitest';
import type { Station } from '../src/domain/network.ts';
import { addAliases, nameParts } from './aliases.ts';

const station = (id: string, name: string, lineIds: string[]): Station => ({
  id,
  name,
  aliases: [],
  lineIds,
  walkLinks: [],
  lat: 48.85,
  lon: 2.35,
  zdc: 0,
});

describe('nameParts', () => {
  it('découpe un nom composé et normalise les parties', () => {
    expect(nameParts('Villejuif – Louis Aragon')).toEqual(['villejuif', 'louis aragon']);
    expect(nameParts('Chardon-Lagache')).toEqual([]);
  });
});

describe('addAliases', () => {
  const build = (manual: Record<string, string[]> = {}) => {
    const stations = [
      station('villejuif-louis-aragon', 'Villejuif – Louis Aragon', ['M7']),
      station('villejuif-leo-lagrange', 'Villejuif – Léo Lagrange', ['M7']),
      station('le-kremlin-bicetre', 'Le Kremlin-Bicêtre', ['M7']),
      station('alma-marceau', 'Alma – Marceau', ['M9']),
      station('censier-daubenton', 'Censier – Daubenton', ['M7', 'M9']),
      station('daubenton', 'Daubenton', ['M9']),
      station('michel-ange-auteuil', 'Michel-Ange – Auteuil', ['M10']),
      station('porte-d-auteuil', 'Porte d’Auteuil', ['M10']),
      station('villejuif-gustave-roussy', 'Villejuif – Gustave Roussy', ['M14']),
    ];
    addAliases(stations, manual);
    return Object.fromEntries(stations.map((s) => [s.id, s.aliases]));
  };

  it('garde les parties propres à une station de la ligne', () => {
    expect(build()['villejuif-louis-aragon']).toEqual(['louis aragon']);
    expect(build()['villejuif-leo-lagrange']).toEqual(['leo lagrange']);
  });

  it('écarte les parties de moins de 6 caractères', () => {
    expect(build()['alma-marceau']).toEqual(['marceau']);
  });

  it('écarte une partie qui désigne une autre station', () => {
    // « daubenton » est le nom d'une autre station.
    expect(build()['censier-daubenton']).toEqual(['censier']);
  });

  it('écarte une partie contenue dans le nom d’une autre station', () => {
    expect(build()['michel-ange-auteuil']).toEqual(['michel ange']);
  });

  it('juge sur tout le réseau, pas seulement sur la ligne', () => {
    // « villejuif » figure sur la 7, la 14 n'a qu'une station Villejuif.
    expect(build()['villejuif-gustave-roussy']).toEqual(['gustave roussy']);
  });

  it('ajoute les alias manuels, normalisés', () => {
    expect(build({ 'le-kremlin-bicetre': ['Le Kremlin'] })['le-kremlin-bicetre']).toEqual([
      'le kremlin',
    ]);
  });

  it('refuse un alias manuel sur une station inconnue', () => {
    expect(() => build({ inconnue: ['x'] })).toThrow('alias.json cite une station inconnue');
  });
});
