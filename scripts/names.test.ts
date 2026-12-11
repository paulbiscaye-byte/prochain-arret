import { describe, expect, it } from 'vitest';
import { INVISIBLE, normalizeName, slugify } from './names.ts';

describe('normalizeName', () => {
  it('retire les caractères invisibles', () => {
    expect(normalizeName('Hôpital Bicêtre​')).toBe('Hôpital Bicêtre');
    expect(normalizeName(' Maison Blanche﻿ ')).toBe('Maison Blanche');
  });

  it('unifie les apostrophes', () => {
    expect(normalizeName("Gare d'Austerlitz")).toBe('Gare d’Austerlitz');
    expect(normalizeName('Aéroport d’Orly')).toBe('Aéroport d’Orly');
  });

  it('écrit les séparateurs « – » entourés d’espaces', () => {
    expect(normalizeName('Villejuif - Louis Aragon')).toBe('Villejuif – Louis Aragon');
    expect(normalizeName('Créteil–Préfecture')).toBe('Créteil – Préfecture');
    expect(normalizeName('Massy – Palaiseau')).toBe('Massy – Palaiseau');
  });

  it('garde les traits d’union collés', () => {
    expect(normalizeName('Saint-Lazare')).toBe('Saint-Lazare');
  });

  it('rend un texte en Unicode NFC', () => {
    expect(normalizeName('Cité')).toBe('Cité');
  });
});

describe('slugify', () => {
  it('donne un identifiant sans accents ni ponctuation', () => {
    expect(slugify('Villejuif – Louis Aragon')).toBe('villejuif-louis-aragon');
    expect(slugify('L’Haÿ-les-Roses')).toBe('l-hay-les-roses');
    expect(slugify('Franklin D. Roosevelt')).toBe('franklin-d-roosevelt');
  });

  it('ne dépend pas du séparateur choisi', () => {
    expect(slugify('Montparnasse-Bienvenüe')).toBe(slugify('Montparnasse – Bienvenüe'));
    expect(slugify('Montparnasse Bienvenüe')).toBe('montparnasse-bienvenue');
  });
});

describe('INVISIBLE', () => {
  it('repère les caractères invisibles, pas l’espace simple', () => {
    expect(INVISIBLE.test('Maison Blanche​')).toBe(true);
    expect(INVISIBLE.test('Maison Blanche')).toBe(true);
    expect(INVISIBLE.test('Maison Blanche')).toBe(false);
  });
});
