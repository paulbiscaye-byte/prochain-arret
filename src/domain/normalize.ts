// Normalisation d'un texte saisi ou d'un nom de station, pour les comparer
// (docs/jeux.md, 5. La ligne, Saisie et validation). Les alias de network.json sont déjà
// passés par cette fonction : le script de données et le jeu partagent donc la même règle.

/** Abréviations remplacées par le mot entier, une fois le texte découpé en mots. */
const WORDS: Record<string, string> = { st: 'saint', ste: 'sainte' };

/** « Saint-Germain-des-Prés » et « st germain des pres » donnent « saint germain des pres ». */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '') // accents
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/\s+/g, ' ') // tabulations et retours à la ligne comptent comme des espaces
    .replace(/[\p{Cc}\p{Cf}]/gu, '') // caractères invisibles (U+200B…)
    .replace(/[-‐‑‒–—'’‘ʼ`.\s]+/gu, ' ')
    .trim()
    .split(' ')
    .map((word) => WORDS[word] ?? word)
    .join(' ');
}
