// Couleurs des pastilles (docs/donnees.md, étape 2).
/** Contraste WCAG 2 entre deux couleurs `#rrggbb`. */
export function contrastRatio(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Le texte d'une pastille : celui d'IDFM s'il contraste d'au moins 4,5 avec le fond (AA,
 * docs/design.md), sinon le noir ou le blanc, celui qui contraste le mieux (donnees.md, étape 2).
 */
export function pillTextColor(
  color: string,
  textColor: string,
  label: string,
  warnings: string[],
): string {
  if (contrastRatio(color, textColor) >= 4.5) return textColor;
  const best = ['#000000', '#ffffff'].reduce((x, y) =>
    contrastRatio(color, y) > contrastRatio(color, x) ? y : x,
  );
  const fmt = (n: number) => n.toFixed(1).replace('.', ',');
  warnings.push(
    `${label} : texte de la pastille ${textColor} trop pâle sur ${color} (contraste ${fmt(contrastRatio(color, textColor))}), remplacé par ${best} (${fmt(contrastRatio(color, best))}).`,
  );
  return best;
}
