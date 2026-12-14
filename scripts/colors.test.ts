import { describe, expect, it } from 'vitest';
import { contrastRatio, pillTextColor } from './colors.ts';

describe('texte des pastilles', () => {
  it('contraste WCAG : noir sur blanc vaut 21', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
  });

  it('garde le texte IDFM quand il contraste assez', () => {
    const warnings: string[] = [];
    expect(pillTextColor('#00643c', '#ffffff', 'RER D', warnings)).toBe('#ffffff');
    expect(warnings).toEqual([]);
  });

  it('prend le noir quand le blanc est trop pâle, et le signale', () => {
    const warnings: string[] = [];
    expect(pillTextColor('#ff1400', '#ffffff', 'RER A', warnings)).toBe('#000000');
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/^RER A : texte de la pastille #ffffff trop pâle/);
  });
});
