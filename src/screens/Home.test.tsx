import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { scopeNetwork } from '../domain/scope';
import { realNetwork } from '../domain/testing/realNetwork';
import { HomeView } from './Home';

describe('Home (écran provisoire)', () => {
  const lines = scopeNetwork(realNetwork, 'base').lines;
  const html = renderToStaticMarkup(<HomeView lines={lines} />);

  it('affiche le titre', () => {
    expect(html).toContain('Prochain arrêt');
  });

  it('affiche les 16 pastilles du métro, chacune avec son numéro', () => {
    expect(html.match(/aria-label="Ligne [^"]+"/g)).toHaveLength(16);
    expect(html).toContain('aria-label="Ligne 1"');
    expect(html).toContain('aria-label="Ligne 14"');
  });

  it('prend les couleurs dans network.json', () => {
    const line7 = lines.find((l) => l.id === 'M7');
    expect(line7).toBeDefined();
    expect(html).toContain(`--pill-color:${line7?.color}`);
  });

  it('propose le mode Nuit par une petite icône, le mode Jour étant le défaut', () => {
    expect(html).toContain('aria-label="Passer en mode Nuit"');
    expect(html).not.toContain('aria-pressed');
  });

  it('écrit « bis » en petit', () => {
    expect(html).toContain('3<small>bis</small>');
    expect(html).toContain('7<small>bis</small>');
  });

  it('prévient si le réseau ne se charge pas', () => {
    const failed = renderToStaticMarkup(<HomeView lines={[]} failed />);
    expect(failed).toContain('Impossible de charger le réseau');
    expect(failed).not.toContain('aria-label="Ligne');
  });
});
