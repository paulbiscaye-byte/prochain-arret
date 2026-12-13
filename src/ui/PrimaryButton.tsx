import type { ButtonHTMLAttributes } from 'react';
import './PrimaryButton.css';

/** Bouton principal : « Valider », « Question suivante », « Jouer ». 52 px de haut. */
export function PrimaryButton({
  className,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={`primary-button ${className ?? ''}`.trim()} {...props} />;
}
