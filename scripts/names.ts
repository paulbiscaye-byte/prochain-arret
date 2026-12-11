// Noms de station venus d'IDFM : nettoyage et identifiants (docs/donnees.md, Pièges).

/** Caractères de contrôle ou de mise en forme (U+200B…) et espaces autres que l'espace simple. */
export const INVISIBLE = /[\p{Cc}\p{Cf}]|[^\S ]/u;

/**
 * Nom d'affichage : NFC, sans caractère invisible, apostrophe ’, tiret « – » entre les parties.
 * Un trait d'union collé reste tel quel : quand il sépare deux parties, c'est noms.json qui le dit.
 */
export function normalizeName(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .replace(/'/g, '’')
    .replace(/ *[–—] *| +- *| *- +/g, ' – ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

/** Identifiant stable : "Villejuif – Louis Aragon" donne "villejuif-louis-aragon". */
export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
