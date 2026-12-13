import { useEffect, useId, useRef, type ReactNode } from 'react';
import './Sheet.css';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

/**
 * Feuille qui monte du bas (lancement d'un jeu). Fenêtre modale native : le focus y reste,
 * la touche Échap et un toucher sur le voile la ferment.
 */
export function Sheet({ open, onClose, title, children }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // Le navigateur peut fermer seul (bouton retour d'Android) : on suit l'état réel.
      onClose={() => {
        if (open) onClose();
      }}
      onClick={(event) => {
        // Le <dialog> couvre tout l'écran : un toucher hors du panneau tombe sur le voile.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="sheet__panel">
        <header className="sheet__head">
          <h2 className="sheet__title" id={titleId}>
            {title}
          </h2>
          <button type="button" className="sheet__close" onClick={onClose} aria-label="Fermer">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M3 3l12 12M15 3L3 15" />
            </svg>
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
