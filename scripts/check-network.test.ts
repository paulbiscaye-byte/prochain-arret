import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { Network } from '../src/domain/network.ts';
import { checkNetwork, forkStation, loadOverrides, MAX_GZIP_BYTES } from './check-network.ts';

const text = readFileSync(new URL('../public/data/network.json', import.meta.url), 'utf8');
const overrides = loadOverrides();
/** Une copie du vrai réseau, à abîmer dans chaque test. */
const copy = () => JSON.parse(text) as Network;
const line = (network: Network, id: string) => network.lines.find((l) => l.id === id)!;
const station = (network: Network, id: string) => network.stations.find((s) => s.id === id)!;

describe('checkNetwork sur le vrai network.json', () => {
  it('ne trouve aucune erreur', () => {
    expect(checkNetwork(copy(), overrides, { gzipBytes: gzipSync(text).length })).toEqual([]);
  });

  it('reste sous 60 Ko compressé', () => {
    expect(gzipSync(text).length).toBeLessThan(MAX_GZIP_BYTES);
  });

  it('trouve la fourche de la 7 après Maison Blanche', () => {
    expect(forkStation(line(copy(), 'M7'))).toBe('maison-blanche');
    expect(forkStation(line(copy(), 'M1'))).toBeUndefined();
  });
});

describe('checkNetwork repère les erreurs', () => {
  const errorsOf = (change: (network: Network) => void, previousIds?: string[]) => {
    const network = copy();
    change(network);
    return checkNetwork(network, overrides, { previousIds });
  };

  it('un ancien terminus redevenu terminus (4 : Mairie de Montrouge)', () => {
    const errors = errorsOf((n) => {
      const l = line(n, 'M4');
      l.terminus = ['porte-de-clignancourt', 'mairie-de-montrouge'];
    });
    expect(errors.join('\n')).toContain('mairie-de-montrouge est encore un terminus');
  });

  it('une station oubliée dans les chemins', () => {
    const errors = errorsOf((n) => {
      const l = line(n, 'M11');
      l.paths = [l.paths[0].filter((id) => id !== 'republique')];
    });
    expect(errors.some((e) => e.startsWith('M11 : chemins'))).toBe(true);
  });

  it('deux stations consécutives trop éloignées', () => {
    const errors = errorsOf((n) => {
      station(n, 'republique').lat += 0.1; // une dizaine de kilomètres plus au nord
    });
    expect(errors.some((e) => e.includes('km'))).toBe(true);
  });

  it('un caractère invisible ou un nom hors NFC', () => {
    const errors = errorsOf((n) => {
      station(n, 'chatelet').name = 'Châtelet​';
      station(n, 'nation').name = 'Nation'.normalize('NFD') + '́';
    });
    expect(errors).toContain('chatelet : caractère invisible dans le nom.');
    expect(errors).toContain('nation : nom hors NFC.');
  });

  it('un alias partagé par deux stations', () => {
    const errors = errorsOf((n) => {
      station(n, 'louvre-rivoli').aliases.push('chatelet');
    });
    expect(errors).toContain('« chatelet » désigne chatelet et louvre-rivoli.');
  });

  it('un alias non normalisé', () => {
    const errors = errorsOf((n) => station(n, 'nation').aliases.push('Nation Trône'));
    expect(errors).toContain('nation : alias non normalisé « Nation Trône ».');
  });

  it('un couloir à sens unique', () => {
    const errors = errorsOf((n) => {
      station(n, 'la-chapelle').walkLinks = [];
    });
    expect(errors).toContain('la-chapelle : walkLinks ne correspond pas à couloirs.json.');
  });

  it('une station disparue sans entrée dans slugs.json', () => {
    const errors = errorsOf(() => {}, ['chatelet', 'ancienne-station']);
    expect(errors).toEqual([
      'La station ancienne-station a disparu : ajouter son nouveau slug dans slugs.json.',
    ]);
  });

  it('un sens unique hors des boucles connues', () => {
    const errors = errorsOf((n) => {
      line(n, 'M2').oneWay = [{ stationIds: ['jaures'], towards: 'nation' }];
    });
    expect(errors.some((e) => e.startsWith('M2 : sens unique inattendu'))).toBe(true);
  });

  it('une correspondance perdue', () => {
    const errors = errorsOf((n) => {
      const s = station(n, 'chatelet');
      s.lineIds = s.lineIds.filter((id) => id !== 'M14');
    });
    expect(errors).toContain('chatelet : lignes M1, M4, M7, M11.');
  });

  it('une fourche déplacée sur la 13 (après la 5e station)', () => {
    const errors = errorsOf((n) => {
      const l = line(n, 'M13');
      l.paths = [l.paths[0], [...l.paths[1].slice(0, 5), ...l.paths[0].slice(5)]];
    });
    expect(errors.some((e) => e.startsWith('M13 : fourche après'))).toBe(true);
  });

  it('un croisement en trop entre la 4 et la 12', () => {
    const errors = errorsOf((n) => {
      station(n, 'chatelet').lineIds.push('M12');
      line(n, 'M12').stationIds.push('chatelet');
    });
    expect(
      errors.some((e) => e.startsWith('M4 et M12 se croisent à') && e.includes('chatelet')),
    ).toBe(true);
  });

  it('une ligne de base en moins', () => {
    const errors = errorsOf((n) => {
      line(n, 'M3bis').scope = 'etendu';
    });
    expect(errors.some((e) => e.startsWith('Lignes de base'))).toBe(true);
  });

  it('un ancien terminus mal recopié dans le réseau', () => {
    const errors = errorsOf((n) => {
      line(n, 'M11').formerTerminus = [{ stationId: 'mairie-des-lilas', until: 2023 }];
    });
    expect(errors).toContain('M11 : formerTerminus ne correspond pas à anciens-terminus.json.');
  });

  it('une station inconnue dans couloirs.json ou anciens-terminus.json', () => {
    const errors = checkNetwork(copy(), {
      ...overrides,
      couloirs: [...overrides.couloirs, ['chatelet', 'chatelet-les-halles']],
      anciensTerminus: { ...overrides.anciensTerminus, M99: [] },
    });
    expect(errors).toContain('couloirs.json cite une station inconnue : chatelet-les-halles');
    expect(errors).toContain('anciens-terminus.json cite une ligne inconnue : M99');
  });

  it('un fichier trop gros', () => {
    const errors = checkNetwork(copy(), overrides, { gzipBytes: MAX_GZIP_BYTES });
    expect(errors).toEqual(['network.json fait 60 Ko compressé (maximum 60).']);
  });
});
