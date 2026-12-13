// Contrats du moteur de questions (docs/architecture.md, Contrats du moteur de questions).

import type { Rng } from '../rng';
import type { ScopedNetwork } from '../scope';

export type AnswerMode = 'choix' | 'saisie';

export type QuestionTypeId =
  | 'terminus-de-ligne'
  | 'ligne-du-terminus'
  | 'lignes-de-station'
  | 'station-entre-lignes'
  | 'station-suivante'
  | 'intrus'
  | 'plus-grosse-correspondance'
  | 'nombre-de-stations';

/**
 * Le sujet d'une question. La maîtrise suit une station, ou les terminus d'une ligne ; une
 * question sur la ligne entière (Q8, nombre de stations) n'a pas de maîtrise propre.
 */
export type Subject =
  | { kind: 'station'; id: string }
  | { kind: 'terminus'; lineId: string }
  | { kind: 'line'; lineId: string };

export interface GenContext {
  /** Réseau déjà filtré sur le périmètre. */
  net: ScopedNetwork;
  rng: Rng;
  mode: AnswerMode;
  /** Ligne imposée (Focus ligne). */
  line?: string;
  /** Poids de tirage d'un sujet : 4 − niveau de maîtrise. Un poids nul écarte le sujet. */
  weights: (subject: Subject) => number;
  /** Clés des questions déjà posées dans la partie. */
  exclude: Set<string>;
}

/** Une proposition : une station (son nom) ou une ligne (son numéro, affiché en pastille). */
export interface Option {
  id: string;
  label: string;
}

/** Combien de propositions toucher : une seule, exactement n, ou autant qu'on veut. */
export type Selection = 'one' | { exactly: number } | 'any';

export type QuestionInput =
  /** Propositions de stations (Q1, Q4 à Q7), de lignes (Q2) ou de fourchettes (Q8) en mode Choix. */
  | { kind: 'options'; options: Option[]; select: 'one' | { exactly: number } }
  /** Grille de toutes les pastilles du périmètre (Q3, et Q2 en mode Saisie). */
  | { kind: 'pills'; lineIds: string[]; select: Selection }
  /** Champ de saisie : `slots` réponses à trouver parmi `expected`, reconnues parmi `candidates`. */
  | { kind: 'text'; slots: number; candidates: string[] };

export interface Question {
  /** Unique et stable, ex. "terminus-de-ligne:M7". */
  key: string;
  type: QuestionTypeId;
  subject: Subject;
  prompt: {
    text: string;
    /** Nom affiché sur une plaque de station. */
    plate?: string;
    /** Ligne affichée en pastille. */
    pill?: string;
    /** Sous-titre. */
    hint?: string;
  };
  input: QuestionInput;
  /** Ids attendus : stations ou lignes. */
  expected: string[];
  /** Acceptés sans être exigés (lignes rejointes par un couloir). */
  tolerated?: string[];
  /** Phrase qui donne toute la réponse, après la réponse du joueur. */
  explain: (v: Verdict) => string;
  /**
   * Mode Saisie : message pour une station réelle mais fausse (« X est bien sur la 7, mais pas
   * au bout »). `null` : pas de message propre à ce type.
   */
  wrongNote?: (stationId: string) => string | null;
}

/** Ce que le joueur a donné : ids touchés ou reconnus, dans l'ordre. */
export interface Answer {
  ids: string[];
}

export type Outcome = 'juste' | 'presque' | 'faux';

/** Jugement d'une réponse (le calcul est dans scoring.ts, T2.3). */
export interface Verdict {
  outcome: Outcome;
  /** Réponses attendues trouvées. */
  found: string[];
  /** Réponses attendues oubliées. */
  missed: string[];
  /** Réponses données ni attendues ni tolérées. */
  extra: string[];
}

/** `null` : rien de sûr à proposer (règle commune de docs/jeux.md). */
export type Generator = (ctx: GenContext) => Question | null;
