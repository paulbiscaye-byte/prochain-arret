import { useEffect } from 'react';

/**
 * Suit la partie visible de l'écran (`window.visualViewport`), qui rétrécit quand le clavier
 * du téléphone s'ouvre (docs/design.md, Champ de saisie et clavier). Pose `--vv-height` et
 * `--vv-top` sur la racine : un écran en `position: fixed` qui s'en sert reste au-dessus du
 * clavier, même sur iOS, où la page ne rétrécit pas.
 */
export function useKeyboardViewport(): void {
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    if (!vv) return;
    const update = () => {
      root.style.setProperty('--vv-height', `${vv.height}px`);
      root.style.setProperty('--vv-top', `${vv.offsetTop}px`);
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      root.style.removeProperty('--vv-height');
      root.style.removeProperty('--vv-top');
    };
  }, []);
}
