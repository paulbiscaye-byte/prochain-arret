import { describe, expect, it } from 'vitest';
import type { Network } from './network';
import { hasExtendedLines, scopeNetwork } from './scope';
import { realNetwork } from './testing/realNetwork';

/** Petit réseau inventé : une ligne de métro et une ligne de RER qui se croisent. */
const tiny: Network = {
  version: 'test',
  sources: [],
  lines: [
    {
      id: 'M1',
      mode: 'metro',
      scope: 'base',
      label: '1',
      color: '#000',
      textColor: '#fff',
      idfmId: 'a',
      stationIds: ['a', 'b'],
      terminus: ['a', 'b'],
      paths: [['a', 'b']],
    },
    {
      id: 'RA',
      mode: 'rer',
      scope: 'etendu',
      label: 'A',
      color: '#f00',
      textColor: '#fff',
      idfmId: 'b',
      stationIds: ['b', 'c'],
      terminus: ['b', 'c'],
      paths: [['b', 'c']],
    },
  ],
  stations: [
    { id: 'a', name: 'A', aliases: [], lineIds: ['M1'], walkLinks: [], lat: 0, lon: 0, zdc: 1 },
    {
      id: 'b',
      name: 'B',
      aliases: [],
      lineIds: ['M1', 'RA'],
      walkLinks: ['c'],
      lat: 0,
      lon: 0,
      zdc: 2,
    },
    { id: 'c', name: 'C', aliases: [], lineIds: ['RA'], walkLinks: ['b'], lat: 0, lon: 0, zdc: 3 },
  ],
};

describe('scopeNetwork', () => {
  it('« Métro » ne garde que les lignes de base et leurs stations', () => {
    const net = scopeNetwork(tiny, 'base');
    expect(net.scope).toBe('base');
    expect(net.lines.map((l) => l.id)).toEqual(['M1']);
    expect(net.stations.map((s) => s.id)).toEqual(['a', 'b']);
    expect(net.station('b')?.lineIds).toEqual(['M1']);
    expect(net.station('c')).toBeUndefined();
  });

  it('retire les couloirs vers une station hors périmètre', () => {
    expect(scopeNetwork(tiny, 'base').station('b')?.walkLinks).toEqual([]);
    expect(scopeNetwork(tiny, 'etendu').station('b')?.walkLinks).toEqual(['c']);
  });

  it('« + RER et tram » garde tout', () => {
    const net = scopeNetwork(tiny, 'etendu');
    expect(net.lines).toHaveLength(2);
    expect(net.stations).toHaveLength(3);
    expect(net.linesOf('b').map((l) => l.id)).toEqual(['M1', 'RA']);
  });

  it('ne modifie pas le réseau reçu', () => {
    scopeNetwork(tiny, 'base');
    expect(tiny.stations[1].lineIds).toEqual(['M1', 'RA']);
    expect(tiny.stations[1].walkLinks).toEqual(['c']);
  });

  it('sur le vrai réseau, « Métro » donne les 16 lignes et aucune ligne hors métro', () => {
    const net = scopeNetwork(realNetwork, 'base');
    expect(net.lines).toHaveLength(16);
    expect(net.lines.every((l) => l.mode === 'metro')).toBe(true);
    for (const station of net.stations) {
      expect(station.lineIds.every((id) => net.line(id) !== undefined)).toBe(true);
      expect(station.walkLinks.every((id) => net.station(id) !== undefined)).toBe(true);
    }
  });
});

describe('réseau étendu disponible', () => {
  it('faux tant que les données ne contiennent que le métro', () => {
    expect(hasExtendedLines(realNetwork)).toBe(realNetwork.lines.some((l) => l.mode !== 'metro'));
    const withRer = {
      ...realNetwork,
      lines: [
        ...realNetwork.lines,
        { ...realNetwork.lines[0], id: 'RA', scope: 'etendu' as const },
      ],
    };
    expect(hasExtendedLines(withRer)).toBe(true);
  });
});
