import { useEffect, useState } from 'react';
import { subscribe } from './announce';

/**
 * Région lue par les lecteurs d'écran, présente dès le démarrage : une région créée déjà
 * remplie n'est presque jamais annoncée (docs/design.md, Accessibilité).
 */
export function Announcer() {
  const [message, setMessage] = useState('');
  useEffect(() => subscribe(setMessage), []);
  return (
    <div className="visually-hidden" role="status" aria-live="polite">
      {message}
    </div>
  );
}
