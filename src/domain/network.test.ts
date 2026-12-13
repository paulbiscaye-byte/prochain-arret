import { describe, expect, it } from 'vitest';
import { indexNetwork, loadNetwork, NETWORK_URL, parseNetwork } from './network';
import { realNetwork } from './testing/realNetwork';

describe('parseNetwork', () => {
  it('accepte le vrai network.json', () => {
    expect(realNetwork.lines.length).toBeGreaterThanOrEqual(16);
  });

  it('refuse une page HTML, un objet vide ou des listes vides', () => {
    expect(() => parseNetwork('<!doctype html>')).toThrow('illisible');
    expect(() => parseNetwork(null)).toThrow();
    expect(() => parseNetwork({})).toThrow();
    expect(() => parseNetwork({ version: 'x', lines: [], stations: [] })).toThrow();
  });
});

describe('indexNetwork', () => {
  const net = indexNetwork(realNetwork);

  it('retrouve lignes et stations par identifiant', () => {
    expect(net.line('M7')?.label).toBe('7');
    expect(net.station('chatelet')?.name).toBe('Châtelet');
    expect(net.line('M99')).toBeUndefined();
    expect(net.station('nulle-part')).toBeUndefined();
  });

  it('donne les lignes d’une station dans l’ordre du réseau', () => {
    expect(net.linesOf('chatelet').map((l) => l.id)).toEqual(['M1', 'M4', 'M7', 'M11', 'M14']);
    expect(net.linesOf('nulle-part')).toEqual([]);
  });

  it('donne les stations d’une ligne dans l’ordre de stationIds', () => {
    const line = net.line('M3bis');
    expect(net.stationsOf('M3bis').map((s) => s.id)).toEqual(line?.stationIds);
    expect(net.stationsOf('M3bis')).toHaveLength(4);
    expect(net.stationsOf('M99')).toEqual([]);
  });

  it('chaque ligne d’une station s’arrête bien à cette station', () => {
    for (const station of net.stations) {
      for (const line of net.linesOf(station.id)) expect(line.stationIds).toContain(station.id);
    }
  });
});

describe('loadNetwork', () => {
  it('télécharge l’adresse du réseau et l’indexe', async () => {
    const urls: string[] = [];
    const net = await loadNetwork(async (url) => {
      urls.push(url);
      return realNetwork;
    });
    expect(urls).toEqual([NETWORK_URL]);
    expect(net.station('chatelet')).toBeDefined();
  });

  it('échoue si le contenu reçu n’est pas un réseau', async () => {
    await expect(loadNetwork(async () => '<html>')).rejects.toThrow();
  });
});
