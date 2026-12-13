# Roadmap

Chaque tâche est faite pour **une session de développement** (Sonnet). Une session lit [CLAUDE.md](../CLAUDE.md), puis sa tâche, puis les sections indiquées dans « À lire ». Elle n'a pas besoin du reste.

**Pour lancer une session**, copier ce message en remplaçant le numéro :

> Lis CLAUDE.md, puis la tâche T2.2 de docs/roadmap.md et les sections qu'elle cite. Implémente-la, fais passer les vérifications, coche la tâche et ajoute une ligne au journal en bas de la roadmap.

**Ordre** : les tâches se font dans l'ordre, sauf mention contraire. Une tâche marquée **(avec Paul)** demande une action de sa part, par exemple créer un compte.

---

## Phase 0 · Fondations

Ordre : T0.0, puis T0.1, puis T0.2. Vercel vient **après** le squelette, car il lui faut un projet qui se construit. Il vient **avant** les données et le jeu, pour que chaque tâche suivante soit testable sur téléphone via son adresse d'aperçu.

### [x] T0.0 · Git, GitHub et Node (avec Paul)

- **Ce que fait Paul** :
  - installer Node.js LTS depuis nodejs.org (installeur macOS), puis vérifier dans un terminal avec `node -v` ;
  - créer sur github.com un dépôt **privé** et **vide** nommé `prochain-arret`.
- **Livrables** :
  - `git init` sur la branche `main` ;
  - `.gitignore` minimal (`.DS_Store`) ;
  - premier commit de la conception (`CLAUDE.md`, `docs/`) ;
  - dépôt relié à GitHub et poussé.
- **Fini quand** : les docs sont visibles sur GitHub et `node -v` affiche une version LTS.

### [x] T0.1 · Squelette du projet

- **À lire** : [architecture.md](architecture.md) (Choix techniques, Arborescence), [design.md](design.md) (Jetons de couleur, Typographie).
- **Prérequis** : T0.0 faite (`node -v` répond).
- **Livrables** :
  - `.gitignore` complété : Node, `dist`, `data/raw`, `.vercel`.
  - Projet Vite + React + TypeScript strict, ESLint et Prettier.
  - Vitest configuré avec un test d'exemple.
  - Arborescence `src/` créée selon architecture.md.
  - `src/styles/tokens.css` repris de la maquette (jetons `light-dark()`, `data-theme` sur `<html>`, Jour par défaut).
  - Polices via `@fontsource`.
  - Un écran d'accueil provisoire qui affiche le titre et les 16 pastilles du métro (couleurs écrites en dur **provisoirement**, retirées en T2.1).
  - Scripts npm : `dev`, `build`, `preview`, `test`, `lint`, `data:build`, `data:check` (les deux derniers peuvent être vides).
  - `README.md` : présentation, commandes, licences.
- **Fini quand** :
  - `npm run dev` affiche l'écran provisoire, conforme aux jetons, en Jour et en Nuit ;
  - `npm test` et `npm run lint` passent ;
  - commit poussé sur GitHub.

### [x] T0.2 · Mise en ligne sur Vercel (avec Paul)

- **À lire** : [architecture.md](architecture.md) (Déploiement, Hors ligne).
- **Ce que fait Paul** : se connecter sur vercel.com avec GitHub, importer le dépôt `prochain-arret` et lancer le premier déploiement, en suivant les étapes 2 et 4 de la section Déploiement.
- **Livrables** :
  - `vercel.json` (réécriture vers `index.html`, en-têtes de cache) ;
  - `vite-plugin-pwa` configuré : manifeste, icônes 192, 512 et *maskable* dessinées d'après design.md, mise en cache de l'appli ;
  - site servi sur `*.vercel.app`.
- **Fini quand** :
  - une adresse profonde (`/jeu/terminus`) rechargée affiche l'appli, pas une erreur 404 ;
  - `/data/network.json` et `/sw.js` sont servis tels quels, pas remplacés par `index.html` ;
  - une branche de test reçoit bien sa propre adresse d'aperçu ;
  - on ouvre l'adresse sur un iPhone et sur un Android ;
  - on peut « Ajouter à l'écran d'accueil » ;
  - l'appli s'ouvre en plein écran et s'affiche **en mode avion** après une première visite.

---

## Phase 1 · Données du métro

### [x] T1.1 · Lignes et stations

- **À lire** : [donnees.md](donnees.md) en entier.
- **Livrables** :
  - `scripts/build-network.ts`, étapes 1 à 3 : téléchargement avec cache, lignes, stations regroupées par zone, noms normalisés.
  - `data/overrides/config.json`.
  - Un `network.json` provisoire, sans ordre des stations.
- **Fini quand** :
  - 16 lignes de métro, avec les bonnes couleurs ;
  - pour chaque ligne, le nombre de stations correspond au tableau de donnees.md ;
  - aucun nom ne contient de caractère invisible ;
  - sur le site en ligne, `/data/network.json` renvoie bien le JSON, pas `index.html` (vérification reportée de T0.2).

### [x] T1.2 · Ordre, embranchements, terminus

- **À lire** : [donnees.md](donnees.md) (étape 4, Modèle de données).
- **Livrables** :
  - `paths`, `terminus` et `oneWay` calculés depuis le GTFS ;
  - ou bien, si le GTFS résiste après une vraie tentative, `ordre.json` manuel. Dans ce cas, noter la raison dans le journal.
- **Fini quand** :
  - les vérités du tableau sur les lignes 4, 7, 11, 13, 14 et 3bis sont justes ;
  - les boucles de la 7bis et de la 10 sont décrites dans `oneWay`.

### [x] T1.3 · Vérifications et corrections manuelles

- **À lire** : [donnees.md](donnees.md) (Vérifications, Fichiers corrigés à la main).
- **Livrables** :
  - `scripts/check-network.ts` avec **toutes** les vérifications de donnees.md ;
  - les étapes 5 à 7 du build : couloirs, alias, rapport ;
  - `couloirs.json`, `alias.json` et `anciens-terminus.json` remplis à partir des listes de départ, en ne gardant que les entrées vérifiées ;
  - `data/rapport.md`.
- **Fini quand** :
  - `npm run data:build` puis `npm run data:check` passent ;
  - le rapport est relu par Paul ;
  - `network.json` fait moins de 60 Ko compressé.

---

## Phase 2 · Cœur logique (sans interface)

### [x] T2.1 · Réseau, périmètre, saisie tolérante

- **À lire** : [architecture.md](architecture.md) (Règle d'or, Reconnaissance d'une saisie), [jeux.md](jeux.md) (5. La ligne, Saisie et validation).
- **Livrables** :
  - `domain/network.ts` (chargement et index), `scope.ts`, `normalize.ts`, `match.ts`, `rng.ts`, avec leurs tests ;
  - l'écran provisoire de T0.1 lit désormais les couleurs depuis `network.json`.
- **Fini quand** :
  - la liste d'entrées réelles de architecture.md donne les résultats attendus ;
  - « villejuif » est reconnu comme ambigu sur la 7 ;
  - aucun import de React dans `domain/`.

### [x] T2.2 · Questions Q1 à Q4, modes Choix et Saisie

- **À lire** : [jeux.md](jeux.md) (Catalogue Q1 à Q4, Mode de réponse, Règle des correspondances), [architecture.md](architecture.md) (Contrats du moteur de questions).
- **Livrables** :
  - `questions/types.ts`, `registry.ts` ;
  - les 4 générateurs ;
  - les tests de propriétés.
- **Fini quand** :
  - 1 000 tirages par type passent les tests de propriétés ;
  - Châtelet en Q3 exige 1, 4, 7, 11, 14 et tolère RER A, B, D en mode étendu ;
  - « 4 et 12 » en Q4 n'a jamais deux bonnes réponses parmi les options.

### [x] T2.3 · Partie, score, maîtrise, persistance

- **À lire** : [jeux.md](jeux.md) (Partie, Score, Maîtrise et progression, Série), [architecture.md](architecture.md) (État persistant).
- **Livrables** :
  - `session.ts`, `scoring.ts`, `mastery.ts` ;
  - `games/terminus.ts` et `games/correspondances.ts` ;
  - les stores `settings` et `progress` avec migration v1.
- **Fini quand** :
  - une partie simulée en test va de bout en bout (10 questions, sans doublon) ;
  - les scores en Choix et en Saisie suivent le tableau ;
  - la série change à minuit, heure de Paris (test avec date simulée).

---

## Phase 3 · V1 jouable

### [x] T3.1 · Composants de base

- **À lire** : [design.md](design.md) (Composants, Thèmes), [maquette.html](maquette.html).
- **Livrables** :
  - `LinePill`, `StationPlate`, `OptionButton`, `PillGrid`, `AnswerSlots`, `TextAnswerField`, `AttemptNotice`, `QuizBar`, `FeedbackPanel`, `GameCard`, `SegmentedControl`, `Sheet` ;
  - une page `/dev/composants` qui montre chaque composant dans tous ses états, en Jour et en Nuit.
- **Fini quand** : la page de démonstration, ouverte sur téléphone, correspond à la maquette. Paul valide.

### [ ] T3.2 · Accueil, lancement, réglages

- **À lire** : [jeux.md](jeux.md) (Lancement d'un jeu, Écrans et navigation), [design.md](design.md) (Écrans).
- **Livrables** :
  - l'accueil avec la carte de progression (`ProgressMap`) et le sélecteur de réseau ;
  - la feuille de lancement ;
  - les Réglages : réseau, thème, vibrations, réinitialisation, export et import de la progression ;
  - la page À propos, avec les crédits de donnees.md.
- **Fini quand** : les réglages survivent à un rechargement et le thème Jour est appliqué par défaut.

### [ ] T3.3 · Partie de quiz, fin, partage

- **À lire** : [jeux.md](jeux.md) (Après chaque réponse, Fin de partie, 1. Terminus, 2. Correspondances), maquettes 2, 2 bis et 3.
- **Livrables** :
  - `QuizScreen` (Choix et Saisie) ;
  - `ResultsScreen` ;
  - le partage : menu de partage du téléphone s'il existe, sinon copie dans le presse-papiers ;
  - les animations et vibrations de design.md.
- **Fini quand** :
  - on joue une partie complète de Terminus et de Correspondances, dans les deux modes, sur téléphone ;
  - le clavier ne masque jamais le champ (iOS et Android).
- **Jalon V1** : envoyer l'adresse aux amis.

### [ ] T3.4 · Finitions V1

- **Livrables** :
  - test Playwright d'une partie complète sur un écran de 360 × 740 ;
  - bandeau « Nouvelle version disponible » ;
  - vérification des budgets (architecture.md), des contrastes et de `prefers-reduced-motion`.
- **Fini quand** : tout passe, et une partie fonctionne en mode avion.

---

## Phase 4 · Plus de jeux

### [ ] T4.1 · Q5 à Q8, Focus ligne

- **À lire** : [jeux.md](jeux.md) (Q5 à Q8, 3. Focus ligne).
- **Fini quand** :
  - Q5 ne pose jamais de question sur un tronçon à sens unique ;
  - Q7 n'est posée que si le maximum est unique ;
  - « Ma ligne » est mémorisée.

### [ ] T4.2 · Quiz express

- **À lire** : [jeux.md](jeux.md) (4. Quiz express).
- **Fini quand** : le chrono de 60 s est fiable même si l'appli passe en arrière-plan, et le récapitulatif liste toutes les questions.

### [ ] T4.3 · Plan de ligne

- **À lire** : [design.md](design.md) (Plan de ligne), maquette 4, [donnees.md](donnees.md) (`paths`, `oneWay`).
- **Livrables** : `LineDiagram`, qui gère le préfixe commun, la fourche, la boucle, les cases vides, la surbrillance et le défilement automatique.
- **Fini quand** : la page de démonstration affiche correctement les 16 lignes, dont la 7, la 13, la 7bis et la 10.

### [ ] T4.4 · La ligne

- **À lire** : [jeux.md](jeux.md) (5. La ligne).
- **Fini quand** :
  - on trouve toutes les stations de la 7 en tapant, avec fautes et sans accents ;
  - « Je sèche » révèle les stations manquantes ;
  - le record par ligne s'affiche dans la feuille de lancement.

---

## Phase 5 · RER et tram

### [ ] T5.1 · Données étendues

- **Livrables** : RER A à E et trams dans `network.json` (`"rer"` et `"tram"` à ajouter dans `config.json`), avec les branches multiples du RER. Vérités ajoutées au fur et à mesure.
- **Fini quand** : `data:check` passe et le rapport des branches du RER est relu par Paul.

### [ ] T5.2 · Interface étendue

- **Livrables** :
  - pastilles RER et tram ;
  - sections dans `PillGrid` ;
  - `LineDiagram` avec plus de deux branches ;
  - le réglage « + RER et tram » activé.
- **Fini quand** : tous les jeux marchent dans le périmètre étendu.

---

## Phase 6 · Classement entre amis

### [ ] T6.1 · Supabase (avec Paul)

- **À lire** : [architecture.md](architecture.md) (Classement entre amis).
- **Livrables** : schéma, règles RLS, création de groupe, pseudo, file d'envoi hors ligne.

### [ ] T6.2 · Écran de classement

- **Livrables** :
  - classement par jeu et par variante, sur la semaine et depuis toujours ;
  - « Toi » mis en avant ;
  - lien d'invitation au groupe.

---

## Idées pour plus tard

- **Défi du jour** : la même partie pour tout le monde, avec la date comme graine. On compare son score dans le groupe.
- **Nouveaux types de questions** : `ordre`, `trajet`, `carte`, `trace` (voir jeux.md).
- **Anecdotes** sur l'histoire des stations (contenu écrit et vérifié à la main).
- **Notifications** « Ta série de 12 jours t'attend » (PWA installée, iOS 16.4 et plus).
- **Lignes 15 à 18** du Grand Paris Express, au fil des ouvertures.
- **Version anglaise** pour les visiteurs.

---

## À valider par Paul

Ce qui attend l'avis de Paul, ou un essai sur son téléphone. La routine automatique (toutes les 2 heures, jusqu'à la fin de la phase 3) ne s'arrête pas pour ces points : elle les note ici, avec le choix qu'elle a fait en attendant, et passe à la suite.

**Pour répondre** : le dire à Claude dans n'importe quelle session, qui met cette liste à jour, ou écrire la réponse sous la ligne. Une ligne cochée est réglée.

- [ ] T1.1 · Relire les noms d'affichage de `data/overrides/noms.json` (39 noms composés ou à trait d'union).
- [ ] T1.3 · Relire `data/rapport.md` (ouvrir le fichier sur GitHub ou dans l'éditeur) : terminus, fourches, sens unique, ordre des stations, les 4 couloirs, les 13 anciens terminus et la liste des alias.
- [ ] T1.3 · Alias : jeux.md disait « une partie n'appartient qu'à une seule station de la ligne ». Choix fait en attendant : une partie n'est gardée que si **aucune autre station du réseau** ne la contient (« Auteuil », « Pantin », « Villejuif », « Montrouge » ne sont donc pas des alias). C'est plus strict, mais un mot comme « montrouge » ne désigne plus Châtillon – Montrouge à tort quand tu penses à Mairie de Montrouge. D'accord ?
- [ ] T2.1 · Fautes de frappe : jeux.md dit « seulement si **une seule** station est à cette distance », architecture.md dit « un seul candidat à la distance **minimale** ». Choix fait en attendant : celui d'architecture.md, plus tolérant. Exemple : « mairie d isy » donne Mairie d'Issy (1 faute), même si Mairie d'Ivry est à 2 fautes, donc aussi sous le seuil. D'accord ?
- [ ] T2.1 · Saisie d'un mot qui n'est pas un alias (« villejuif », « pantin », « alma ») : le jeu répond « ambigu » et listera les stations qui contiennent ce mot, même s'il n'y en a qu'une, plutôt que de deviner. Une faute dans ce mot (« villejuf ») donne « station inconnue ». D'accord ?
- [ ] T1.3 · Alias manuels ajoutés : « bnf » (Bibliothèque François Mitterrand) et « cdg etoile » (Charles de Gaulle – Étoile). À compléter si tu as d'autres surnoms en tête. Idée notée en T2.1 : « 4 septembre » pour Quatre-Septembre (aujourd'hui non reconnu).
- [ ] T2.2 · Q4 en Saisie (« Quelle station relie la 2 et la 4 ? ») : toute station qui relie les deux lignes est juste. Si tu tapes une station reliée à l'autre ligne **par un couloir** (Gare du Nord pour la 2 et la 4), c'est compté comme une erreur, alors qu'en Choix ces stations ne sont jamais proposées en leurre, car trop douteuses. Faut-il plutôt les ignorer en Saisie (ni juste ni faux), avec un message « Presque : il faut passer par un couloir » ?
- [ ] T2.2 · Maîtrise : le sujet de Q2 (« Nation est le terminus de quelle ligne ? ») est la **station**, pas « les terminus de la ligne ». Et pour Q4 en Saisie, c'est la station tirée au sort qui compte, même si tu en tapes une autre qui relie aussi les deux lignes. Choix fait en attendant : le plus simple, sans règle nouvelle. D'accord ?
- [ ] T2.3 · Score en Choix quand il faut toucher **exactement n** propositions (Q1 : « Valider · 2 sur 3 ») : une proposition fausse prend la place d'une juste. Le tableau du score dit « presque = exactement une erreur (un oubli **ou** un en trop) » ; ici il y a à la fois un oubli et un en trop. Choix fait en attendant : cet échange compte pour **une** erreur, donc « presque » (0,5 pt), sinon Q1 en Choix ne serait jamais « presque ». D'accord ?
- [ ] T2.3 · Maîtrise : le +2 de la Saisie s'applique à toutes les questions d'une partie en Saisie, y compris Q2 et Q3 (grille de pastilles, à peine plus dure qu'en Choix pour Q3). Choix fait en attendant : la règle de jeux.md telle quelle. Faut-il garder +1 pour la grille ?
- [ ] T2.3 · Record : un seul par jeu, quels que soient le réseau (Métro ou + RER et tram) et le mode (Choix ou Saisie). Faut-il les séparer ?
- [ ] T2.3 · Record : la toute première partie n'est un « Nouveau record » que si le score dépasse 0, et un score égal au record n'en est pas un nouveau. D'accord ?
- [ ] T3.1 · Ouvrir https://prochain-arret-theta.vercel.app/dev/composants sur ton téléphone, en Jour puis en Nuit (bouton lune en haut à droite), et comparer avec la maquette : pastilles, plaque, propositions, grille, cases et champ de saisie, barre du quiz, panneau de réponse, cartes de jeu, sélecteurs, feuille du bas. Sur iPhone, regarder aussi le champ désactivé (pas trop pâle ?).
- [ ] T3.1 · Choix de dessin faits en attendant, faute de règle : une question « presque » est un segment **moitié vert, moitié rouge** dans la barre du quiz ; une pastille **choisie avant validation** a un anneau bleu nuit et un petit ✓ ; une proposition **en trop** garde un texte gris (plutôt que transparent, pour rester lisible). D'accord ?
| 2026-12-13 | T3.1 | `src/ui/` : `LinePill` (formes métro, RER, tram), `StationPlate`, `OptionButton`, `PillGrid`, `AnswerSlots`, `TextAnswerField`, `AttemptNotice`, `QuizBar`, `FeedbackPanel`, `GameCard`, `SegmentedControl`, `Sheet` (fenêtre `<dialog>` native), plus `PrimaryButton` (bouton principal, utilisé par plusieurs composants), `labels.ts` (textes communs : « 2,5 pts », « Presque : 4 sur 5 ») et `Announcer` (région unique lue par les lecteurs d'écran). Page `/dev/composants` (`screens/DevComponents.tsx`), chargée à part pour ne pas alourdir le démarrage, livrée aussi en ligne pour que Paul la voie sur son téléphone ; exemples tirés de `network.json`. Vérifiée à 360 × 740 en Jour et en Nuit : rien ne déborde, zones tactiles ≥ 44 px, texte ≥ 13 px. Animations juste/faux et `prefers-reduced-motion` posées dans les composants. **Écarts, design.md mis à jour** : jetons `--scrim` (voile de la feuille) et `--shadow` ; segment « presque » de la `QuizBar`, pastille choisie de la `PillGrid` ; annonces par une région unique (une région `aria-live` créée déjà remplie n'est pas lue) ; « à la deuxième » en toutes lettres (un « e » en exposant ferait moins de 13 px). Formes RER et tram montrées avec une ligne de métro, en attendant T5.1. Reste pour T3.3 : suivi du clavier (`visualViewport`), vibrations. Relecture par un sous-agent : feuille qui ne se rouvrait plus après une fermeture par le navigateur (corrigé), annonces jamais lues (corrigé), ids en double (corrigé par `useId`), libellés RER et tram inventés dans la démo (retirés), indices fixes dans la démo, options corrigées sorties du parcours au clavier (`aria-disabled`), résumé texte de la barre du quiz, retour au toucher, ombres. Écartés : barre de temps non lue (Quiz express, T4.2), plaque en titre (choix de l'écran, T3.3), `text-wrap: balance` absent d'iOS 16.4 (sans danger). **Attend Paul** : essai sur téléphone et choix de dessin, dans « À valider ». Aucune dépendance ajoutée. |
