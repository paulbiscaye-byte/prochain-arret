// Annonces pour lecteur d'écran, affichées par <Announcer /> (monté une fois dans App).

type Listener = (message: string) => void;
let listener: Listener | null = null;

export function subscribe(next: Listener): () => void {
  listener = next;
  return () => {
    if (listener === next) listener = null;
  };
}

/** Fait lire un message. Le même message répété est relu : on vide d'abord la région. */
export function announce(message: string): void {
  const current = listener;
  if (!current) return;
  current('');
  setTimeout(() => current(message), 50);
}
