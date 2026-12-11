import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Home } from './Home';

describe('Home (écran provisoire)', () => {
  const html = renderToStaticMarkup(<Home />);

  it('affiche le titre', () => {
    expect(html).toContain('Prochain arrêt');
  });

  it('affiche les 16 pastilles du métro, chacune avec son numéro', () => {
    expect(html.match(/aria-label="Ligne [^"]+"/g)).toHaveLength(16);
    expect(html).toContain('aria-label="Ligne 1"');
    expect(html).toContain('aria-label="Ligne 14"');
  });

  it('écrit « bis » en petit', () => {
    expect(html).toContain('3<small>bis</small>');
    expect(html).toContain('7<small>bis</small>');
  });
});
