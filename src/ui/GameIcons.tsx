// Petits dessins des cartes de jeu (docs/maquette.html, écran 1), aux couleurs des lignes
// tirées des données.
import './GameIcons.css';

/** Terminus : un trait de ligne entre deux cercles de terminus. */
export function TerminusIcon({ color }: { color: string }) {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" className="game-icon">
      <path d="M6 15h18" stroke={color} strokeWidth="6" strokeLinecap="round" />
      <circle className="game-icon__stop" cx="6" cy="15" r="4.5" />
      <circle className="game-icon__stop" cx="24" cy="15" r="4.5" />
    </svg>
  );
}

/** Correspondances : trois pastilles qui se chevauchent. */
export function CorrespondancesIcon({ colors }: { colors: [string, string, string] }) {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" className="game-icon">
      <circle cx="11" cy="11" r="7.5" fill={colors[0]} />
      <circle cx="19" cy="11" r="7.5" fill={colors[1]} />
      <circle cx="15" cy="19" r="7.5" fill={colors[2]} />
    </svg>
  );
}

/** Quiz express : un chronomètre, l'aiguille aux couleurs d'une ligne. */
export function ExpressIcon({ color }: { color: string }) {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" className="game-icon">
      <circle className="game-icon__ink" cx="15" cy="17" r="9.5" fill="none" />
      <path className="game-icon__ink" d="M15 17V11.5M12 4.5h6" strokeLinecap="round" />
      <path d="M15 17l4 3" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/** Défi du jour : une page de calendrier, l'en-tête aux couleurs d'une ligne. */
export function DailyIcon({ color }: { color: string }) {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" className="game-icon">
      <rect className="game-icon__ink" x="5" y="7" width="20" height="18" rx="3" fill="none" />
      <path d="M5 12.5h20" stroke={color} strokeWidth="5" />
      <path className="game-icon__ink" d="M10 4.5v5M20 4.5v5" strokeLinecap="round" />
      <circle className="game-icon__dot" cx="15" cy="19" r="2.5" />
    </svg>
  );
}

/** La ligne : un trait de ligne vertical et ses stations, aux couleurs d'une ligne. */
export function LineIcon({ color }: { color: string }) {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" className="game-icon">
      <path d="M15 3v24" stroke={color} strokeWidth="6" strokeLinecap="round" />
      {[7, 13, 19, 25].map((cy) => (
        <circle key={cy} className="game-icon__station" cx="15" cy={cy} r="3" />
      ))}
    </svg>
  );
}
