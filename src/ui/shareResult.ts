// Partage du résultat d'une partie (docs/jeux.md, Fin de partie).

/** Partage : menu du téléphone s'il existe, sinon presse-papiers. */
export async function shareResult(text: string): Promise<'partage' | 'copie' | 'annule' | 'echec'> {
  if (typeof navigator.share === 'function' && (navigator.canShare?.({ text }) ?? true)) {
    try {
      await navigator.share({ text });
      return 'partage';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'annule';
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copie';
  } catch {
    return copyWithSelection(text) ? 'copie' : 'echec';
  }
}

/** Copie de secours, quand le presse-papiers moderne est refusé (page non sécurisée, vieux navigateur). */
function copyWithSelection(text: string): boolean {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    area.remove();
  }
}

/** Ce qu'on affiche après une copie, ou si rien n'a marché. */
export const SHARE_MESSAGES = {
  copie: 'Résultat copié. Colle-le dans un message.',
  echec: 'Impossible de partager ou de copier le résultat.',
} as const;
