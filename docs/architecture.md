# Architecture technique

## Choix techniques

| Sujet | Choix | Pourquoi |
|---|---|---|
| Langage | TypeScript en mode `strict` | Les erreurs de données sont détectées avant d'arriver au joueur. |
| Interface | React (dernière version stable) | Standard, très bien maîtrisé par les modèles. |
| Outillage | Vite | Démarrage instantané, build statique simple. |
| Styles | CSS natif avec variables (jetons de [design.md](design.md)), un fichier CSS par composant | C'est la même approche que la maquette : on reprend son CSS presque tel quel. Pas de Tailwind. |
| État global | Zustand avec persistance dans `localStorage` | Léger, et la persistance est intégrée. |
| Navigation | React Router, en mode navigateur | Adresses lisibles, bouton retour du téléphone. |
| PWA | `vite-plugin-pwa` (Workbox) | Installation sur l'écran d'accueil et fonctionnement hors ligne. |
| Polices | `@fontsource/barlow` et `@fontsource/barlow-semi-condensed` | Servies avec l'appli, donc disponibles hors ligne. |
| Tests | Vitest pour la logique ; Playwright pour un parcours de bout en bout sur un écran mobile (phase 3), avec le Chrome installé sur le Mac (`channel: 'chrome'`) | La logique du jeu est la partie critique. |
| Scripts de données | TypeScript exécuté directement par Node, sans outil en plus | Mêmes types que l'appli. |
| Code source | Git, dépôt GitHub privé | Historique, sauvegarde, et source des déploiements. |
| Hébergement | Vercel, offre Hobby (gratuite pour un usage personnel non commercial), reliée au dépôt GitHub | Déploiement à chaque push, une adresse d'aperçu par branche, adresse `*.vercel.app` gratuite. Vite est reconnu automatiquement. |
| Classement (phase 6) | Supabase, offre gratuite | Postgres et API sans serveur à écrire. |

**Dépendances** : pas d'autre dépendance sans raison écrite dans le journal de la [roadmap](roadmap.md). Il n'y a ni bibliothèque de composants, ni bibliothèque d'animation, ni bibliothèque de dates : tout reste simple.

## Arborescence

```
/
├─ CLAUDE.md                  consignes pour les sessions de développement
├─ README.md                  présentation, commandes, licences
├─ docs/                      conception (source de vérité)
├─ data/
│  ├─ raw/                    sources téléchargées (ignoré par git)
│  ├─ overrides/              corrections manuelles (voir donnees.md)
│  └─ rapport.md              généré par data:build
├─ scripts/
│  ├─ build-icons.ts          dessine les icônes (npm run icons:build)
│  ├─ build-network.ts
│  ├─ names.ts              nettoyage des noms de station et identifiants (testé)
│  ├─ gtfs.ts               lecture du GTFS et rattachement des arrêts aux stations (testé)
│  ├─ order.ts              ordre des stations, terminus, embranchements, boucles (testé)
│  ├─ aliases.ts            alias des stations : parties de noms composés et alias.json (testé)
│  ├─ colors.ts             texte des pastilles : noir ou blanc si celui d'IDFM contraste trop peu (testé)
│  ├─ report.ts             écrit data/rapport.md
│  ├─ check-budgets.ts      budgets de poids (voir Budgets), lancé à la fin de npm run build
│  └─ check-network.ts      vérifications de donnees.md, aussi lancées par data:build et les tests
├─ public/
│  ├─ data/network.json       généré, versionné
│  └─ icons/                  générées, versionnées
├─ src/
│  ├─ main.tsx · App.tsx · routes.tsx
│  ├─ domain/                 logique pure, sans React, entièrement testée
│  │  ├─ network.ts           types, chargement, index (station → lignes, ligne → stations…)
│  │  ├─ scope.ts             filtrage selon le réglage « Métro » ou « + RER et tram »
│  │  ├─ normalize.ts         normalisation du texte saisi
│  │  ├─ match.ts             reconnaissance tolérante d'une saisie parmi des candidats
│  │  ├─ rng.ts               aléatoire reproductible (mulberry32 avec une graine)
│  │  ├─ geo.ts               distance à vol d'oiseau entre deux stations (Q6)
│  │  ├─ lineLayout.ts        mise en page d'un plan de ligne : tronc, fourche, boucle, arborescence (RER)
│  │  ├─ daily.ts             défi du jour : graine tirée de la date, « 14 décembre »
│  │  ├─ lineGame.ts          La ligne : entrées, fin, record par ligne (trouvées puis temps)
│  │  ├─ questions/
│  │  │  ├─ types.ts          Question, Answer, Verdict
│  │  │  ├─ registry.ts       id → générateur, modes où chaque type existe (`typeModes`)
│  │  │  ├─ terminusDeLigne.ts, ligneDuTerminus.ts, lignesDeStation.ts, stationEntreLignes.ts,
│  │  │  │  stationSuivante.ts, intrus.ts, plusGrosseCorrespondance.ts, nombreDeStations.ts
│  │  ├─ session.ts           déroulé d'une partie : file de questions, réponses, score
│  │  ├─ scoring.ts           juste, presque, faux ; points
│  │  ├─ mastery.ts           niveaux de maîtrise, poids de tirage, pourcentage
│  │  ├─ streak.ts            série de jours, jour à Paris
│  │  ├─ saisie.ts            une entrée tapée en Saisie : trouvée, fausse (avec son message), déjà donnée, inconnue, ambiguë
│  │  ├─ share.ts             texte partagé en fin de partie
│  │  └─ testing/realNetwork.ts  le vrai network.json, pour les tests seulement
│  ├─ games/                  une configuration par jeu (types, proportions, chrono, modes permis) ;
│  │                          La ligne n'en a pas (`LINE_GAME_ID`), mais elle a ses réglages (`GameId`)
│  ├─ state/
│  │  ├─ network.ts           téléchargement unique du réseau (`fetch`) et hook useNetwork
│  │  ├─ persisted.ts         format enregistré, valeurs par défaut, remise en ordre, migrations
│  │  ├─ store.ts             le magasin Zustand unique, enregistré dans localStorage
│  │  ├─ settings.ts          réseau, thème, vibrations, réglages par jeu
│  │  └─ progress.ts          maîtrise, records, série
│  ├─ ui/                     composants (LinePill, StationPlate, OptionButton, PillGrid,
│  │                          AnswerSlots, TextAnswerField, LineDiagram, ProgressMap, QuizBar,
│  │                          FeedbackPanel, GameCard, GameIcons, SegmentedControl, Sheet,
│  │                          PageHeader…), useKeyboardViewport (clavier du téléphone),
│  │                          vibrate, shareResult (partage ou copie du résultat),
│  │                          UpdateBanner (bandeau de mise à jour)
│  ├─ screens/                Home, LaunchSheet, QuizScreen (et quizStates : états des
│  │                          propositions, bouton « Valider »), LineGameScreen, ResultsScreen,
│  │                          SettingsScreen, AboutScreen, DevComponents, DailyPlate (plaque du Défi du jour) ; gameInfo (nom,
│  │                          description, niveau et dessin de chaque jeu)
│  ├─ env.d.ts                versions posées au build (__APP_VERSION__, __APP_BUILD__)
│  └─ styles/                 tokens.css, base.css, fonts.css, contrast.test.ts (contrastes)
├─ playwright.config.ts       tests de bout en bout : site construit, écran de 360 × 740
└─ tests/                     tests de bout en bout (les tests unitaires sont à côté du code)
   └─ partie.spec.ts          parties complètes, mode avion, budgets de temps, animations réduites
```

**Règle d'or** : `src/domain/` n'importe jamais React ni le navigateur. Tout ce qui décide (questions, score, maîtrise, saisie) y vit et y est testé. Les écrans ne font qu'afficher et transmettre les actions.

## Contrats du moteur de questions

```ts
type AnswerMode = 'choix' | 'saisie';

interface GenContext {
  net: ScopedNetwork;            // réseau déjà filtré sur le périmètre
  rng: Rng;
  mode: AnswerMode;
  line?: string;                 // imposée par Focus ligne
  weights: (subject: Subject) => number; // poids de maîtrise : 4 − niveau
  exclude: Set<string>;          // clés des questions déjà posées dans la partie
}

interface Question {
  key: string;                   // unique et stable, ex. "terminus-de-ligne:M7"
  type: QuestionTypeId;
  subject: Subject;              // { kind: 'station', id } | { kind: 'terminus', lineId } | { kind: 'line', lineId } (Q8, sans maîtrise)
  prompt: { text: string; plate?: string; pill?: string; hint?: string };
  input:
    | { kind: 'options'; options: Option[]; select: 'one' | { exactly: number } }
    | { kind: 'pills'; lineIds: string[]; select: 'one' | { exactly: number } | 'any' } // grille de pastilles
    | { kind: 'text'; slots: number; candidates: string[] }; // saisie : `slots` réponses à trouver parmi `expected`
  expected: string[];            // ids attendus (stations ou lignes)
  tolerated?: string[];          // acceptés sans être exigés (couloirs)
  explain: (v: Verdict) => string;
  wrongNote?: (stationId: string) => string | null; // Saisie : message pour une station réelle mais fausse
}

interface Option { id: string; label: string }   // station (son nom) ou ligne (son numéro)
interface Answer { ids: string[] }               // ids touchés ou reconnus, dans l'ordre
interface Verdict {
  outcome: 'juste' | 'presque' | 'faux';         // calculé par scoring.ts
  found: string[]; missed: string[]; extra: string[];
}

type Generator = (ctx: GenContext) => Question | null; // null = rien de sûr à proposer
```

- `select` de la grille : `'one'` pour Q2 en Saisie, `{ exactly: 2 }` si la station est terminus de deux lignes, `'any'` pour Q3 (on ne dit pas combien de lignes chercher).
- `slots` vaut en général le nombre de réponses attendues (Q1 : une case par terminus). Pour Q4 en Saisie, `expected` contient **toutes** les stations qui relient les deux lignes et `slots` vaut 1 : n'importe laquelle est juste.
- Un sujet de poids nul n'est jamais tiré.
- Q6 (intrus) et Q8 (fourchettes) n'existent qu'en Choix (`typeModes` dans `registry.ts`) : en Saisie, leur générateur rend `null`.
- **Configuration d'un jeu** (`GameConfig`, `src/games/`) : `mix` donne les types et leurs parts (arrondies au plus fort reste) ; une part peut avoir des types de rechange tirés au hasard (`or`, Focus ligne : Q4 ou Q8). Si un type ne donne rien, la session essaie ses rechanges, puis les autres types du jeu, de la plus grosse part à la plus petite. `perLine` : le jeu exige une ligne et garde son record par ligne (`focus:M7`, `Session.recordKey`). `timeLimit` (secondes) et `scoring: 'count'` : Quiz express ; `questionCount` est alors une réserve. `timeLeftMs(début, maintenant, durée)` calcule le chrono sur l'heure réelle, `stopSession` retire la question en cours quand le temps est écoulé. `daily` (Défi du jour) : types dans l'ordre de `mix`, poids tous égaux (la maîtrise du joueur ne change rien), le jour donné par l'appelant avec une graine `dailySeed(jour)`, pas de record ; les réponses sont gardées dans `progress.daily` après chaque réponse (`saveDailyAnswers`), avec les clés des questions ; `replayAnswers` reprend un défi en cours ou reconstruit son écran de fin, seulement si les clés sont les mêmes.
- Chaque générateur renvoie `null` plutôt qu'une question douteuse ([règle commune](jeux.md#catalogue-des-types-de-questions)). La session essaie alors un autre type ou un autre sujet.
- Les **tests de propriétés** font tourner chaque générateur 1 000 fois avec des graines différentes, sur tout le réseau, et vérifient :
  - qu'au moins une réponse est attendue ;
  - que les options sont uniques ;
  - que chaque réponse attendue est vraie dans `network.json` et qu'aucun leurre ne l'est ;
  - que l'explication contient toutes les réponses attendues ;
  - que le texte n'a ni `undefined` ni double espace.

## Reconnaissance d'une saisie (`match.ts`)

```ts
match(input: string, candidates: Station[]): 
  | { kind: 'exact' | 'corrige'; station: Station; typed: string }
  | { kind: 'ambigu'; stations: Station[] }
  | { kind: 'aucun' }
```

- On compare la saisie normalisée aux noms et alias normalisés des candidats.
- **Ordre** : correspondance exacte, puis alias, puis distance d'édition (seuils dans [jeux.md](jeux.md#5-la-ligne-phase-4)), avec un **seul** candidat à la distance minimale.
- **Mots d'un nom qui ne sont pas un alias** (« villejuif », « pantin », « alma ») : résultat `ambigu`, avec tous les candidats dont le nom contient ces mots, même s'il n'y en a qu'un. Ce cas passe avant les fautes de frappe.
- **Égalité** : plusieurs candidats au même niveau (même nom, même alias, même distance) donnent `ambigu`. On ne choisit jamais au hasard.
- Le téléchargement de `network.json` est fourni par l'appelant (`loadNetwork(download)`) : `src/domain/` n'utilise pas `fetch`.
- La logique du jeu décide ensuite quoi faire du résultat. Pour Terminus en Saisie, par exemple, on reconnaît la station parmi tout le périmètre, puis on vérifie si c'est un terminus.
- Les tests contiennent une liste d'entrées réelles : « chatelet », « chatelet les halles », « st lazare », « montparnasse », « tolbiak », « louis aragon », « villejuif » (→ ambigu), « gare du nrd », « pere lachaise », « Porte de la villette ». « chatelet les halles » ne donne rien en périmètre Métro : c'est le nom de la gare du RER.

## État persistant

Une clé dans `localStorage`, versionnée :

```ts
interface Persisted {
  settings: {
    scope: 'base' | 'etendu';
    theme: 'jour' | 'nuit' | 'auto';   // 'jour' par défaut
    vibrations: boolean;
    games: Record<GameId, { mode: AnswerMode; line?: string }>;
  };
  progress: {
    mastery: Record<string, number>;   // "station:chatelet" | "terminus:M7" → 0..3
    records: Record<string, BestScore>; // "terminus" | "focus:M7" | "ligne:M7" → { score, day, timeMs? }
    streak: { current: number; best: number; lastDay: string }; // jour à Paris, "2026-12-02"
    played: number;
    daily?: { day: string; keys: string[]; answers: string[][]; score: number; done: boolean }; // défi du jour en cours ou fini
  };
  league?: { deviceId: string; pseudo: string; groupCode: string; queue: PendingScore[] }; // classement entre amis (phase 6)
}
```

- **La ligne** : son record (`ligne:M7`) garde aussi `timeMs`, le temps de la partie, qui départage deux parties avec autant de stations trouvées. Un `timeMs` invalide est retiré à la relecture.
- **Format réel** : un seul magasin Zustand (`state/store.ts`), lu par `useSettings` et `useProgress`. Zustand écrit `{ "state": { settings, progress, league }, "version": 1 }` sous la clé `prochain-arret` : le numéro de version est donc à côté de l'état, pas dans un champ `v`.
- **Relecture** : ce qui est relu est toujours remis en ordre (`cleanPersisted`) : une valeur invalide reprend sa valeur par défaut, sans erreur.
- **Migrations** : une fonction par version (`migrate1to2`…). Les identifiants inconnus (station disparue) sont ignorés sans erreur.
- **Écriture** : les réglages à chaque changement ; la progression seulement à la fin d'une partie terminée (une partie abandonnée ne compte pas), jamais à chaque frappe. Exception : `progress.daily` est écrit après chaque réponse du Défi du jour, pour qu'on ne puisse pas le recommencer (la maîtrise, la série et le nombre de parties ne changent qu'à la fin).
- **Sauvegarde** : un bouton « Exporter ma progression » (fichier JSON) dans les Réglages, et l'import correspondant. On l'ajoute en phase 3, car c'est le seul moyen de changer de téléphone sans compte.
  - Format : `{ "app": "prochain-arret", "version": 1, "exported": "2026-12-13", "progress": { … } }`. Seule la progression y est : les réglages restent ceux du téléphone.
  - Export : menu de partage du téléphone s'il sait partager un fichier (iPhone surtout), sinon téléchargement.
  - Import : un fichier d'une autre appli, abîmé, de plus d'1 Mo ou d'une version plus récente est refusé ; sinon il est migré et remis en ordre comme l'état relu, puis remplace la progression après confirmation dans la page.

## Hors ligne et mises à jour

- Workbox précharge l'appli, les polices, les icônes et `network.json` à l'installation du service worker : tout est servi depuis le cache, et change seulement avec une nouvelle version (donc par le bandeau).
- Quand une nouvelle version est prête, un petit bandeau propose « Nouvelle version disponible, recharger ». On ne recharge jamais en pleine partie.
  - `UpdatePrompt` (`src/App.tsx`) utilise `useRegisterSW` de `vite-plugin-pwa` (`registerType: 'prompt'`) et montre `UpdateBanner` hors des adresses `/jeu/…` (partie et écran de fin) ; il attend le retour à l'accueil.
  - « Recharger » active le nouveau service worker, puis la page se recharge ; ✕ cache le bandeau ; il revient si l'appli trouve encore une nouvelle version, ou au prochain lancement.
  - Une appli installée reste ouverte longtemps : on cherche une nouvelle version chaque fois qu'elle revient au premier plan.
- `network.json` contient sa `version`. En cas de changement, les maîtrises des stations disparues sont ignorées.

## Déploiement

**Prérequis sur l'ordinateur** : Node.js LTS (qui fournit `npm`) et git. Vérifier avec `node -v` et `git --version`.

1. **Dépôt GitHub** privé (`prochain-arret`), branche principale `main`. Paul le crée sur github.com, vide (sans README ni licence), puis on y pousse le dépôt local.
2. **Vercel** : Paul se connecte sur vercel.com avec son compte GitHub, puis fait « Add New… → Project », importe le dépôt et autorise l'application Vercel à y accéder. Vercel reconnaît Vite : commande `npm run build`, dossier `dist`, Node LTS. On ne change rien, puis « Deploy ».
3. **`vercel.json`** à la racine du projet :
   - la réécriture renvoie `index.html` pour les adresses de l'appli (`/jeu/terminus`…) ;
   - les fichiers qui existent (`/data/network.json`, `/sw.js`, `/assets/…`) restent servis tels quels ;
   - le service worker n'est jamais mis en cache par le navigateur, sinon les mises à jour n'arrivent pas.

   ```json
   {
     "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }],
     "headers": [
       { "source": "/sw.js", "headers": [{ "key": "Cache-Control", "value": "public, max-age=0, must-revalidate" }] },
       { "source": "/assets/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] }
     ]
   }
   ```

4. **Adresse** : `prochain-arret-theta.vercel.app` (le nom `prochain-arret` seul était pris). Elle est gratuite. Un domaine à soi reste optionnel (environ 10 € par an), à brancher dans Vercel.
5. **Déploiements** :
   - chaque push sur `main` met le site en production ;
   - chaque autre branche reçoit sa propre adresse d'aperçu, pratique pour tester sur téléphone avant de fusionner.
6. **Pas de secret** dans le dépôt : les futures clés Supabase (phase 6) iront dans les variables d'environnement Vercel. Seule la clé publique `anon` est exposée dans l'appli.

## Classement entre amis (phase 6)

Le schéma complet est dans `supabase/schema.sql` : on le colle une fois dans l'éditeur SQL du projet Supabase.

- Tables Supabase :
  - `groups` : `code` (6 caractères parmi `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, sans I, L, O, 0 ni 1 qu'on confond), `created_at` ;
  - `scores` : `id`, `group_code`, `pseudo`, `device_id`, `game`, `variant`, `score`, `duration_ms`, `created_at` ;
  - `id` est un UUID tiré par le téléphone : un score renvoyé deux fois (réponse perdue en route) n'est enregistré qu'une fois ;
  - `created_at` est l'heure de la partie, donnée par le téléphone (un score envoyé plus tard, après une partie hors ligne, garde son heure) ;
  - `variant` (`src/domain/league.ts`) : `choix` ou `saisie` pour Terminus, Correspondances et Quiz express, suivi de `-etendu` en « + RER et tram » (`saisie-etendu`) ; `M7-choix` pour Focus ligne (`M7-choix-etendu` en « + RER et tram ») ; `M7` pour La ligne ; le jour (`2026-12-14`) pour le Défi du jour.
- **Sécurité au niveau des lignes (RLS)** :
  - insertion anonyme dans `scores` autorisée si `group_code` existe dans `groups` ;
  - aucune lecture directe des tables : un groupe se crée par la fonction `create_group()`, qui tire un code libre ; on vérifie un code par `group_exists(code)` ; on lit les scores d'un groupe par `group_scores(code)`, qui exige le code et ne rend pas le `device_id`, seulement son empreinte SHA-256 (`player`, pour reconnaître « Toi » sans permettre d'envoyer des scores au nom d'un autre) (une lecture « filtrée par `group_code` » par une simple règle RLS laisserait lire tous les groupes) ;
  - aucune modification, aucune suppression.
- **Côté joueur** (Réglages, section « Classement entre amis ») :
  - un pseudo, sans mot de passe, de 1 à 20 caractères ;
  - un `device_id` aléatoire stocké sur le téléphone ;
  - un **code de groupe** à partager dans la conversation WhatsApp des amis : « Créer un groupe » en tire un, « Rejoindre un groupe » en demande un ;
  - le pseudo, le groupe, le `device_id` et la file d'envoi sont dans `league` de l'état persistant (pas dans le fichier de sauvegarde : ils restent ceux du téléphone).
- **Configuration** : `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (clé publique), dans les variables d'environnement de Vercel et, pour le Mac, dans `.env.local` (non versionné, modèle dans `.env.example`). Sans elles, la section n'apparaît pas et rien n'est envoyé.
- **Envoi** : par `fetch` sur l'API REST de Supabase (PostgREST), sans la bibliothèque `@supabase/supabase-js` (environ 40 Ko compressés pour trois appels).
- **Hors ligne** : une partie terminée, quand on est dans un groupe, met son score dans une file (100 au plus, les plus anciens partent d'abord). La file part au lancement de l'appli, après chaque partie, au retour du réseau et au retour de l'appli au premier plan, un score par envoi (un score déjà enregistré répond « conflit » : il est retiré de la file comme envoyé). Un score refusé pour de bon par le serveur (code Postgres d'une contrainte) est retiré de la file ; un score refusé par la règle du groupe (groupe introuvable, heure du téléphone en avance) ou par un autre 400 reste dans la file et on passe au suivant ; une coupure, une panne du serveur ou un envoi de plus de 10 s arrête l'envoi, le reste attend. Un score ajouté pendant un envoi part au tour suivant du même envoi.
- **Durée** : de l'ouverture de l'écran de partie à la fin ; pour un Défi du jour repris, seulement depuis la reprise.
- **Triche** : on n'en fait pas un sujet, c'est entre amis. On limite seulement les valeurs : score entre 0 et 1000 (une partie de quiz est sur 10, mais le Quiz express compte les bonnes réponses et La ligne les stations trouvées, jusqu'à plus de 60 sur un RER), durée positive et de moins d'un jour, partie d'il y a moins de 30 jours. Rien ne limite le nombre d'appels anonymes à `create_group` et `group_exists` : risque accepté.

## Budgets

| Mesure | Budget |
|---|---|
| JavaScript initial (compressé) | < 200 Ko |
| `network.json` (compressé, métro + RER + tram) | < 150 Ko |
| Premier affichage en 4G | < 2 s |
| Démarrage d'une partie | < 300 ms |
| Animations | 60 images par seconde sur un téléphone moyen |

**Vérification** :

- les poids par `scripts/check-budgets.ts`, à la fin de chaque `npm run build` (sur le Mac comme sur Vercel) : un build trop lourd échoue ;
- les temps par `npm run test:e2e`, sur le site construit, dans Chrome sur le Mac : premier affichage avec un réseau « Slow 4G » (150 ms, 1,6 Mbit/s), démarrage d'une partie du toucher sur « Jouer » à la barre du quiz. Le processeur du Mac est plus rapide que celui d'un téléphone : ces mesures sont des garde-fous, pas des mesures de téléphone ;
- les animations : rien de mesuré automatiquement, à regarder sur téléphone.

## Navigateurs visés

Safari iOS 16.4 et plus, Chrome Android (deux dernières versions), plus Chrome, Firefox et Safari sur ordinateur pour le développement. Le développement se fait dans une fenêtre de 360 × 740 px, la taille de référence de la maquette.
