import { describe, expect, it } from 'vitest';
import { normalize } from './normalize';

describe('normalize', () => {
  it('met en minuscules et retire les accents', () => {
    expect(normalize('Père Lachaise')).toBe('pere lachaise');
    expect(normalize('Montparnasse – Bienvenüe')).toBe('montparnasse bienvenue');
    expect(normalize('ÉGLISE DE PANTIN')).toBe('eglise de pantin');
  });

  it('unifie tirets, apostrophes, points et espaces', () => {
    expect(normalize('Gare d’Austerlitz')).toBe('gare d austerlitz');
    expect(normalize("Gare d'Austerlitz")).toBe('gare d austerlitz');
    expect(normalize('Villejuif - Louis   Aragon')).toBe('villejuif louis aragon');
    expect(normalize('Franklin D. Roosevelt')).toBe('franklin d roosevelt');
    expect(normalize('  Chardon-Lagache ')).toBe('chardon lagache');
    expect(normalize('gare\tdu nord')).toBe('gare du nord');
    expect(normalize('porte d‘orleans')).toBe('porte d orleans');
  });

  it('écrit « saint » et « sainte » en entier', () => {
    expect(normalize('st lazare')).toBe('saint lazare');
    expect(normalize('St-Germain-des-Prés')).toBe('saint germain des pres');
    expect(normalize('ste marie')).toBe('sainte marie');
    expect(normalize('Stalingrad')).toBe('stalingrad');
  });

  it('retire les caractères invisibles', () => {
    expect(normalize('Aéroport d’Orly​')).toBe('aeroport d orly');
    expect(normalize('Hôpital​Bicêtre')).toBe('hopitalbicetre');
  });

  it('traite les ligatures', () => {
    expect(normalize('Œuvre')).toBe('oeuvre');
  });
});
