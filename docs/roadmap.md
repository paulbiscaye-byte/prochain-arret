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

### [x] T3.2 · Accueil, lancement, réglages

- **À lire** : [jeux.md](jeux.md) (Lancement d'un jeu, Écrans et navigation), [design.md](design.md) (Écrans).
- **Livrables** :
  - l'accueil avec la carte de progression (`ProgressMap`) et le sélecteur de réseau ;
  - la feuille de lancement ;
  - les Réglages : réseau, thème, vibrations, réinitialisation, export et import de la progression ;
  - la page À propos, avec les crédits de donnees.md.
- **Fini quand** : les réglages survivent à un rechargement et le thème Jour est appliqué par défaut.

### [x] T3.3 · Partie de quiz, fin, partage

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

### [x] T3.4 · Finitions V1

- **Livrables** :
  - test Playwright d'une partie complète sur un écran de 360 × 740 ;
  - bandeau « Nouvelle version disponible » ;
  - vérification des budgets (architecture.md), des contrastes et de `prefers-reduced-motion`.
- **Fini quand** : tout passe, et une partie fonctionne en mode avion.

---

## Phase 4 · Plus de jeux

### [x] T4.1 · Q5 à Q8, Focus ligne

- **À lire** : [jeux.md](jeux.md) (Q5 à Q8, 3. Focus ligne).
- **Fini quand** :
  - Q5 ne pose jamais de question sur un tronçon à sens unique ;
  - Q7 n'est posée que si le maximum est unique ;
  - « Ma ligne » est mémorisée.

### [x] T4.2 · Quiz express

- **À lire** : [jeux.md](jeux.md) (4. Quiz express).
- **Fini quand** : le chrono de 60 s est fiable même si l'appli passe en arrière-plan, et le récapitulatif liste toutes les questions.

### [x] T4.3 · Plan de ligne

- **À lire** : [design.md](design.md) (Plan de ligne), maquette 4, [donnees.md](donnees.md) (`paths`, `oneWay`).
- **Livrables** : `LineDiagram`, qui gère le préfixe commun, la fourche, la boucle, les cases vides, la surbrillance et le défilement automatique.
- **Fini quand** : la page de démonstration affiche correctement les 16 lignes, dont la 7, la 13, la 7bis et la 10.

### [x] T4.4 · La ligne

- **À lire** : [jeux.md](jeux.md) (5. La ligne).
- **Fini quand** :
  - on trouve toutes les stations de la 7 en tapant, avec fautes et sans accents ;
  - « Je sèche » révèle les stations manquantes ;
  - le record par ligne s'affiche dans la feuille de lancement.

### [x] T4.5 · Défi du jour

Ajoutée le 2026-12-14 à la demande de Paul, faite avant T4.4.

- **À lire** : [jeux.md](jeux.md) (6. Défi du jour).
- **Fini quand** :
  - deux téléphones ont le même défi le même jour (test : même date, même défi ; date suivante, autre défi) ;
  - on ne peut le jouer qu'une fois par jour, et on revoit ses réponses ensuite ;
  - le texte partagé suit le format de jeux.md.

---

## Phase 5 · RER et tram

### [x] T5.1 · Données étendues

- **Livrables** : RER A à E et trams dans `network.json` (`"rer"` et `"tram"` à ajouter dans `config.json`), avec les branches multiples du RER. Vérités ajoutées au fur et à mesure.
- **Fini quand** : `data:check` passe et le rapport des branches du RER est relu par Paul.

### [x] T5.2 · Interface étendue

- **Livrables** :
  - pastilles RER et tram ;
  - sections dans `PillGrid` ;
  - `LineDiagram` avec plus de deux branches ;
  - le réglage « + RER et tram » activé : passer `EXTENDED_SCREENS_READY` à vrai dans `src/screens/extendedScope.ts` (grisé depuis T5.1, données prêtes mais écrans non) ;
  - rendre les tests laissés de côté en T5.1 : plan de ligne du RER (`src/domain/lineLayout.test.ts`, plus de deux branches), contrastes des pastilles RER et tram (`src/styles/contrast.test.ts` : texte blanc sous 4,5 sur RER A, RER B, T6, T9, T14), générateurs sur le **vrai** RER (`withRer` de `questions.test.ts` invente encore un faux RER) ;
  - une sauvegarde importée avec « + RER et tram » est acceptée aujourd'hui : à vérifier une fois le réglage actif.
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

- **Défi du jour, en groupe** : comparer son score du défi dans le classement entre amis (phase 6).
- **Nouveaux types de questions** : `ordre`, `trajet`, `carte`, `trace` (voir jeux.md).
- **Anecdotes** sur l'histoire des stations (contenu écrit et vérifié à la main).
- **Notifications** « Ta série de 12 jours t'attend » (PWA installée, iOS 16.4 et plus).
- **Lignes 15 à 18** du Grand Paris Express, au fil des ouvertures.
- **Version anglaise** pour les visiteurs.

---

## À valider par Paul

Ce qui attend l'avis de Paul, ou un essai sur son téléphone. La routine automatique (toutes les 2 heures, jusqu'à T6.2) ne s'arrête pas pour ces points : elle les note ici, avec le choix qu'elle a fait en attendant, et passe à la suite.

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
- [ ] T3.2 · Ouvrir https://prochain-arret-theta.vercel.app sur ton téléphone : accueil (carte de progression, série, sélecteur de réseau, deux jeux), feuille de lancement (touche un jeu), Réglages et À propos (lien en bas de l'accueil). Essayer surtout, sur iPhone, **Exporter ma progression** (le menu de partage doit s'ouvrir : « Enregistrer dans Fichiers ») puis **Importer une progression** avec ce fichier. Et le thème Automatique : changer le mode du téléphone, puis revenir dans l'appli.
- [ ] T3.2 · Choix faits en attendant, faute de règle : « + RER et tram » est **visible mais grisé** tant que les données n'ont que le métro (phase 5), avec dans les Réglages « Le RER et le tram arrivent plus tard. » (jeux.md interdit les « bientôt » pour les jeux ; faut-il plutôt cacher ce choix jusqu'à la phase 5 ?) ; Réglages atteints par un lien « Réglages et À propos » **en bas** de l'accueil (l'en-tête est déjà plein) ; Vibrations en « Activées / Coupées » ; le fichier exporté ne contient que la progression, pas les réglages ; pourcentage arrondi vers le bas. D'accord ?
- [x] T3.2 · « Jouer » mène pour l'instant à un écran d'attente (« L'écran de partie arrive avec la prochaine mise à jour »), remplacé par la vraie partie en T3.3, au prochain passage. *Réglé en T3.3 : l'écran d'attente est supprimé.*
- [ ] T3.3 · **Jalon V1** : sur ton téléphone (iPhone et, si possible, un Android), joue une partie complète de **Terminus** et de **Correspondances**, en **Choix** puis en **Saisie** (le mode se règle dans la feuille de lancement). Regarde surtout, en Saisie, que **le clavier ne cache jamais le champ** ni la question, et que le clavier reste ouvert entre deux questions (« OK » passe à la suite). Essaie aussi ✕ (« Quitter ? »), le bouton retour d'Android, **Partager** à la fin (menu de partage, ou « Résultat copié ») et **Rejouer**. Si tout va bien, tu peux envoyer l'adresse aux amis.
- [ ] T3.3 · Choix faits en attendant, faute de règle : une question à **une seule** réponse (Q2, Q4 en Choix, Q2 en Saisie) se valide **dès le toucher**, sans bouton « Valider » ; en Saisie, un lien « Passer » est toujours sous le champ ; « Station inconnue », « Plusieurs stations » et « Déjà trouvée » s'affichent dans le bandeau rouge sans compter comme une erreur ; pas de vibration pour « presque » ; la partie est enregistrée au toucher de « Voir le résultat » (après la dernière question, ✕ mène au résultat). L'écran de fin liste aussi les questions « presque », pas seulement les ratées. D'accord ?
- [ ] T3.3 · Titre « presque » : quand tout est trouvé mais avec une erreur (une station fausse tapée, ou une ligne en trop cochée en Correspondances), le titre dit « Presque : 2 sur 2 », qui ressemble à un sans-faute. Faut-il un autre libellé, par exemple « Presque : 1 erreur » ?
- [ ] T3.3 · Une partie peut poser deux questions qui se donnent la réponse : « Balard est le terminus de quelle ligne ? » puis « Quels sont les terminus de la ligne 8 ? ». Faut-il éviter, dans une même partie, deux questions sur la même ligne ou la même station ? (Règle de jeu à décider : rien n'est changé pour l'instant.)
- [ ] T3.4 · Bandeau « Nouvelle version disponible » : essaie-le sur ton téléphone, **appli installée** sur l'écran d'accueil. Après un prochain envoi en ligne, ferme puis rouvre l'appli (ou laisse-la en arrière-plan puis reviens) : le bandeau doit apparaître en bas de l'accueil, « Recharger » charge la nouvelle version, ✕ le cache. Mode avion : ouvre l'appli une fois en ligne, passe en mode avion, ferme-la, rouvre-la et joue une partie.
- [ ] T3.4 · Choix faits en attendant, faute de règle : le bandeau n'apparaît **ni pendant une partie ni sur son écran de fin** (il attend le retour à l'accueil) ; ✕ le cache jusqu'à la prochaine nouvelle version ou au prochain lancement. D'accord ?
- [ ] T4.1 · Ouvre **Focus ligne** sur ton téléphone : choisis ta ligne dans la feuille de lancement (elle revient en premier, sous « Ma ligne », la fois suivante), joue une partie en Choix puis en Saisie. Regarde surtout les nouvelles questions : « station suivante » (direction donnée par un terminus), « intrus », « plus de correspondances » et « combien de stations ». Sur la 7 et la 13, vérifie que les directions des branches sont justes ; sur la 10 et la 7bis, qu'aucune question ne porte sur la boucle.
- [ ] T4.1 · Choix faits en attendant, faute de règle : la dernière question de Focus ligne est une Q4 **ou** une Q8 **à pile ou face** (jeux.md dit Q8 « rare » : faut-il moins souvent ?) ; Q8 n'a pas de maîtrise (elle porte sur la ligne entière) ; sujet de maîtrise de Q5 = la station à trouver, de Q6 = l'intrus ; un intrus n'est jamais relié à la ligne par un couloir ; Q8 n'existe pas pour la 3bis (4 stations) ; dans Focus ligne, Q4 nomme d'abord ta ligne (« Quelle station relie la ligne 12 et la ligne 4 ? ») ; rien ne change dans Correspondances. Le bouton « Jouer La ligne 7 » de l'écran de fin est arrivé avec T4.4. Sur la 7bis (8 stations), la bonne fourchette de Q8 est toujours la première, « 5 à 9 » : faut-il accepter des fourchettes qui commencent à 0, ou ne pas poser Q8 sur les petites lignes ? D'accord ?
- [ ] T4.2 · Joue un **Quiz express** sur ton téléphone, en Choix puis en Saisie. Essaie de passer sur une autre appli pendant 20 secondes, puis reviens : le chrono doit avoir continué. Regarde si 700 ms suffisent pour voir les états des réponses, et si le clavier reste ouvert entre deux questions en Saisie.
- [ ] T4.2 · Choix faits en attendant, faute de règle : Q8 n'est pas dans Quiz express ; parts 15 % Q1, 10 % Q2, 20 % Q3, 15 % Q4, 20 % Q5, 10 % Q6, 10 % Q7 ; le temps continue de s'écouler en arrière-plan (sinon on pourrait réfléchir hors de l'appli) ; une question en cours à la fin du temps ne compte pas ; une partie sans aucune réponse n'est pas enregistrée ; le Quiz express compte pour la maîtrise comme les autres jeux. D'accord ?
- [ ] T4.3 · Ouvre https://prochain-arret-theta.vercel.app/dev/composants sur ton téléphone, section **LineDiagram** en bas : choisis chaque ligne (surtout la 7, la 13, la 7bis et la 10), en « Tout », « En partie » (touche « Trouver une station » : la station s'éclaire et le plan défile) et « Je sèche ». Regarde la boucle de la 10 et de la 7bis : la flèche ↓/↑ en haut de chaque côté de la boucle te parle-t-elle ? (Choix fait en attendant : une flèche seule, sans texte.)
- [ ] T4.5 · **Défi du jour** (ajouté à ta demande, carte blanche) : joue-le sur ton téléphone, partage le résultat à un ami, et vérifie qu'il a le même défi que toi. Choix faits, à valider ou à changer : le nom « Défi du jour » (autres idées : « Le quotidien », « La rame du jour », « Terminus du jour ») ; 5 questions en Choix, de la plus simple à la plus dure (terminus → lignes d'une station → station entre deux lignes → station suivante → intrus) ; toujours sur le Métro, même si tu as choisi « + RER et tram » ; chaque réponse est gardée tout de suite : quitter en cours de route reprend le défi au même endroit, sans pouvoir changer ses réponses ; pas de record, mais le défi compte pour la série et la maîtrise. Remarque : deux questions du même défi peuvent porter sur la même ligne (le 14 décembre : terminus de la 4, puis station suivante sur la 4). Limite connue : un ami qui n'a pas encore pris la dernière mise à jour de l'appli peut avoir un autre défi le même jour.
- [ ] T4.4 · Joue **La ligne** sur ton téléphone (dernière carte de l'accueil, « Expert ») : choisis la 7 dans la feuille de lancement, tape des stations avec et sans accents, avec une petite faute (« tolbiak »), une station d'une autre ligne (« gare du nord »), un mot partagé (« villejuif »), puis touche « Je sèche ». Regarde surtout que **le champ reste au-dessus du clavier** et que le plan défile jusqu'à la station trouvée. Rouvre ensuite la feuille : ton record doit s'afficher (« Record : 3 / 38 en 00:15 ») et sous la pastille 7 (« 3/38 »). Essaie aussi « Jouer La ligne 7 » à la fin d'un **Focus ligne**.
- [ ] T4.4 · Choix faits en attendant, faute de règle : une station trouvée vaut **+2** de maîtrise (comme en Saisie, puisqu'on la tape) ; « Je sèche » demande **confirmation** (« Les stations manquantes seront révélées ») ; le choix de la ligne se fait dans la **feuille de lancement** (comme Focus ligne), pas sur un écran à part ; le chrono continue en arrière-plan ; le texte partagé n'a **pas de carrés** (« 21/38 en 06:12 · série de 5 jours ») ; l'écran de fin montre le **plan entier** avec les stations révélées en gris ; « Jouer La ligne 7 » (fin de Focus ligne) fait de la 7 ta « Ma ligne » de La ligne ; une partie finie par « Je sèche » **sans aucune station trouvée** compte quand même pour la série (et met −1 à toutes les stations) : faut-il plutôt ne pas l'enregistrer, comme un Quiz express sans réponse ? D'accord ?
- [ ] T4.4 · Sur **Android** (clavier Gboard), vérifie que la validation automatique ne laisse pas revenir le mot tapé dans le champ après qu'une station est trouvée (le clavier « compose » les mots, ce qui ne se voit pas sur le Mac).
- [ ] T4.5 · **Plaque du Défi du jour** (variante A) : ouvre l'accueil sur ton téléphone, joue le défi, quitte au milieu (la plaque dit « en cours »), reprends-le, puis regarde l'état « fait » : score, carrés ✓ ½ ✕, Partager, Revoir, compte à rebours. Dans le texte partagé, « presque » reste 🟨 alors que la plaque montre ½ : ça te va ?
- [ ] T5.1 · **Rapport des branches du RER** : ouvre `data/rapport.md` (sur GitHub ou dans l'éditeur), tableau « Lignes » puis « Ordre des stations », lignes A à E et trams. Regarde surtout les **terminus** trouvés dans les horaires : RER C (Saint-Quentin-en-Yvelines, Dourdan – La Forêt, Saint-Martin-d'Étampes, Versailles Château, Pontoise, Massy – Palaiseau, Juvisy ; pas de Versailles Chantiers ni d'Argenteuil) et RER D (Gare de Lyon, Juvisy, Villiers-le-Bel – Gonesse – Arnouville et Goussainville comptent comme terminus, Orry-la-Ville non). Le jeu demandera « Quels sont les terminus du RER D ? » avec cette liste : faut-il la réduire aux « vrais » bouts de ligne (fichier manuel) ? Rien n'est montré aux joueurs avant T5.2.
- [ ] T5.1 · Choix faits en attendant : les deux gares du RER D qui portent le nom d'une station du métro s'appellent **« Malesherbes (Loiret) »** et **« Saint-Fargeau (Seine-et-Marne) »** ; la 14 et le T7 à **Aéroport d'Orly** forment une seule station (deux zones IDFM à 450 m) ; environ 80 noms du RER et du tram réécrits avec « – » entre les parties (« Massy – Palaiseau », « Nanterre – Ville », « La Croix de Berny – Fresnes »…, liste dans `data/overrides/noms.json`) ; 11 couloirs ajoutés (Châtelet ↔ Châtelet – Les Halles, Auber, Haussmann – Saint-Lazare, Magenta, Champ de Mars, Nanterre, Stade de France ; liste dans donnees.md). D'accord ?
- [ ] T5.1 · **Saisie en mode Métro** : les alias doivent être uniques sur tout le réseau, RER et tram compris. Ajouter le RER fait donc perdre 8 surnoms, **même en mode Métro** : « barbes » (à cause de Châteaudun – Barbès, T9), « bagneux » (gare du RER B), « chatillon », « charles de gaulle » (aéroport), « la courneuve », « asnieres », « gennevilliers », « prefecture ». Taper « barbes » donne maintenant « Plusieurs stations » au lieu de Barbès – Rochechouart. Faut-il des surnoms propres au mode Métro (un peu de travail en T5.2), ou en remettre certains à la main ?
- [ ] T5.2 · **+ RER et tram** : sur ton téléphone, choisis « + RER et tram » sur l'accueil, puis joue une partie de chaque jeu. Regarde surtout **La ligne** sur le RER A, B, C et D : le plan est une **arborescence** (le plus long trajet de haut en bas, et chaque autre branche en retrait juste sous sa gare d'embranchement, par exemple Poissy sous Maisons-Laffitte ; à Corbeil-Essonnes, la deuxième branche porte « depuis Corbeil-Essonnes »). Te parle-t-il ? Tu peux aussi l'ouvrir sur https://prochain-arret-theta.vercel.app/dev/composants, section **LineDiagram**, en choisissant un RER.
- [ ] T5.2 · Choix faits en attendant, faute de règle : le texte des pastilles **RER A, RER B, T6, T9 et T14 est noir** (IDFM l'écrit en blanc, mais le blanc n'atteint pas le contraste AA demandé par design.md ; le script prend le noir dès qu'un texte est sous 4,5) ; les branches du RER qui retrouvent la ligne finissent par « ↳ rejoint Corbeil-Essonnes » (« ↳ rejoint la ligne plus loin » dans La ligne tant que cette gare n'est pas trouvée) ; le jeu s'appelle « La ligne RER A » et « Focus ligne RER A » (la lettre seule ne dirait pas que c'est le RER) ; la carte de progression passe une ligne de plus de 38 stations sur deux rangées, et devient haute en « + RER et tram » (environ 40 rangées : les jeux passent sous le bas de l'écran) ; dans la feuille de lancement, les titres « Métro », « RER », « Tram » s'ajoutent sous « Autres lignes », et il faut faire défiler les 36 pastilles avant « Jouer ». D'accord ?
- [ ] T3.4 · Contraste : une pastille **choisie à tort** dans la grille (Correspondances) est estompée à 40 %, ce qui rend son numéro peu lisible (sous le contraste AA demandé par design.md). Faut-il la garder nette, avec seulement le ✕ rouge ? Rien n'est changé pour l'instant.

---

## Journal

Une ligne par tâche terminée ou par décision prise en cours de route : date, tâche, ce qui a été fait, écarts par rapport aux docs.

| Date | Tâche | Notes |
|---|---|---|
| 2026-12-02 | Conception | Docs et maquette rédigés (Opus). |
| 2026-12-11 | Conception | Hébergement choisi : Vercel + GitHub (au lieu de Cloudflare Pages). Ajout de T0.0. Constat : ni Node.js ni npm ne sont installés sur le Mac de Paul. |
| 2026-12-11 | T0.0 | Node v26.15.0 et npm 11.21.3 installés par Paul via nvm (`.nvmrc` = 26). Dépôt git local créé sur `main`, premier commit de la conception. Dépôt GitHub `paulbiscaye-byte/prochain-arret` créé (public) et poussé. GitHub CLI 2.107.0 installé, connexion via `gh auth login` (HTTPS). |
| 2026-12-11 | T0.1 | Squelette en place : Vite 8, React 19, React Router 8, Vitest 5, ESLint 10, Prettier. **TypeScript 6 et non 7** : `typescript-eslint` ne gère pas encore la version 7. Autres paquets : ceux du lint (`typescript-eslint`, `@eslint/js`, `globals`, plugins React, `eslint-config-prettier`) et les types Node. Zustand, `tsx` et `vite-plugin-pwa` seront ajoutés quand ils serviront. L'écran provisoire a un interrupteur Jour/Nuit non mémorisé. Build visant iOS 16.4, pour que `light-dark()` soit traduit (pas encore essayé sur un vrai iPhone). Quand la maquette et design.md diffèrent, design.md est suivi : `--plate` `#1a2b66` (maquette : `#16245c`) et « bis » en exposant. |
| 2026-12-11 | T0.2 (code) | Ajout de `vercel.json`, de `vite-plugin-pwa` 2.0 et des icônes, dessinées par `scripts/build-icons.ts` (sans nouvelle dépendance). Pas de rechargement automatique ni de bandeau pour l'instant : une nouvelle version s'applique après fermeture complète de l'appli (bandeau en T3.4). Installation et hors ligne vérifiés sur le Mac dans Chrome, serveur éteint (le navigateur intégré à l'appli Claude refuse les service workers). `npm audit` signale 4 alertes modérées dans `workbox-build`, un outil de build absent du site livré : pas de correction forcée. **Reste, avec Paul** : Vercel et essais sur téléphones. `/data/network.json` n'existe pas encore : vérifier en T1.1 qu'il est servi tel quel. |
| 2026-12-11 | T0.2 | Site en ligne : https://prochain-arret-theta.vercel.app (projet Vercel importé par Paul, offre Hobby). Vérifié : adresse profonde, en-têtes de cache, hors ligne, adresse d'aperçu pour une branche (branche d'essai supprimée ensuite). Essais de Paul sur iPhone et Android : écran d'accueil, plein écran, mode avion. Les adresses d'aperçu demandent une connexion à Vercel (protection par défaut, laissée en place). |
| 2026-12-11 | T1.1 | `data:build` écrit un `network.json` provisoire : 16 lignes, 321 stations, comptes par ligne conformes à donnees.md, sans ordre ni terminus. Écarts, docs mis à jour : `config.json` ne contient que le métro (RER et tram en T5.1) ; scripts exécutés par Node seul, sans `tsx` (aucune dépendance ajoutée). `noms.json` créé (39 noms composés ou à trait d’union) : **à relire par Paul**. Ligne 3 : « Pereire » au lieu du « Pereire – Levallois » d’IDFM (choix de Paul ; l’identifiant reste `pereire-levallois`). La ligne 18 est encore « prochainement active » dans le référentiel au 2026-12-11. |
| 2026-12-12 | T1.2 | Ordre, terminus, fourches et boucles calculés depuis le GTFS (méthode principale, pas d’`ordre.json`). Les 803 quais du métro se rattachent tous par identifiant. Vérités du tableau justes, mêmes 321 stations par ligne qu’en T1.1. Zip téléchargé (170 Mo) depuis le lien public de transport.data.gouv.fr et lu avec la commande `unzip` : aucune dépendance ajoutée. donnees.md précisé : trajets à écarter, sens de référence, ordre dans les boucles, contenu de `oneWay`, sens unique ajouté au tableau des vérités (à vérifier en T1.3). |
| 2026-12-12 | Thème | À la demande de Paul, l’interrupteur « Jour · Nuit » du bas de l’accueil devient un petit bouton lune/soleil en haut à droite (`src/ui/ThemeToggle.tsx`). Jour reste le mode par défaut. design.md et jeux.md mis à jour. Choix pas encore mémorisé : il le sera avec les réglages en T3.2. |
| 2026-12-12 | Routine | Routine créée dans l'appli Claude, à la demande de Paul (« Prochain arrêt : tâche suivante », toutes les 2 heures, Opus 5.5) : à chaque passage, contrôle du travail précédent, une tâche de la roadmap, relecture par un sous-agent indépendant et vérification à l'écran, puis push sur `main` si tout passe. Elle se met en pause une fois la phase 3 cochée. Les validations de Paul vont dans « À valider par Paul » sans bloquer (choix de Paul). |
| 2026-12-12 | T1.3 | `scripts/check-network.ts` fait toutes les vérifications de donnees.md (vérités du tableau, structure, fichiers corrigés à la main, slugs de la version précédente lue avec git, moins de 60 Ko compressé : 12 Ko) ; `data:build` le lance à la fin, et un test aussi. Étapes 5 à 7 du build : couloirs, alias (`scripts/aliases.ts`), rapport (`scripts/report.ts`, `data/rapport.md`). Couloirs : 4 paires du métro confirmées par `transfers.txt` du GTFS ; celles qui passent par une gare du RER attendent T5.1. Anciens terminus : les 13 de la liste, années vérifiées. `slugs.json` créé vide. **Écarts, docs mis à jour** : `src/domain/normalize.ts` créé dès maintenant (prévu en T2.1), car les alias de `network.json` doivent être déjà normalisés ; T2.1 le reprendra. Nouveau champ `formerTerminus` dans le modèle (Q1 en a besoin et `network.json` est la seule source). Règle des alias durcie (unicité sur tout le réseau, pas seulement sur la ligne) : **question à Paul**. Les vérités sont écrites dans `check-network.ts`. Pour T2.1 : « villejuif » n'est plus un alias, `match.ts` devra donc rendre « ambigu » à partir des parties de noms. **Attend Paul** : relecture du rapport. |
| 2026-12-13 | T2.1 | `src/domain/` : `network.ts` (vérification de surface, index, `loadNetwork` qui reçoit la fonction de téléchargement : pas de `fetch` dans `domain/`), `scope.ts`, `match.ts` (Damerau-Levenshtein), `rng.ts` (mulberry32), avec leurs tests sur le vrai `network.json` (`src/domain/testing/realNetwork.ts`, d'où `resolveJsonModule` dans `tsconfig.app.json`). Les entrées réelles d'architecture.md donnent les résultats attendus, « villejuif » est ambigu sur la 7. L'accueil provisoire lit les lignes dans `network.json` (`src/state/network.ts`, un seul téléchargement) ; `provisionalLines.ts` supprimé. Bug trouvé par les tests et corrigé : une station juste au-dessus du seuil de fautes était acceptée. **Écarts, architecture.md précisé** : un mot de nom qui n'est pas un alias donne « ambigu » ; les égalités donnent « ambigu » ; « chatelet les halles » ne donne rien en périmètre Métro (c'est la gare du RER). Fautes de frappe : architecture.md suivi plutôt que jeux.md, qui diffère. **Questions à Paul** dans « À valider ». Aucune dépendance ajoutée. |
| 2026-12-13 | T2.2 | `src/domain/questions/` : `types.ts`, `registry.ts`, `wording.ts` (formulations françaises, espaces insécables), `pick.ts` (tirage pondéré, leurres), les 4 générateurs Q1 à Q4 en Choix et en Saisie, et leurs tests : 1 000 tirages par type, mode et périmètre, plus un parcours de chaque sujet du réseau. Châtelet exige 1, 4, 7, 11 et 14 et tolère RER A, B, D en étendu : vérifié sur **trois RER inventés** dans le test, car `network.json` n'a pas encore de RER (à revérifier en T5.1). « 4 et 12 » n'a jamais deux bonnes réponses parmi les options. **Écarts, docs mis à jour** : architecture.md (`select` sur la grille de pastilles, `slots` = nombre de réponses à trouver, `wrongNote` pour les messages de Q1 en Saisie, types `Option`, `Answer`, `Verdict`) ; jeux.md (lignes voisines de Q2, sous-titre « 2 lignes à trouver. », Q4 sans leurre relié par un couloir, Q4 en Saisie accepte toute station commune). Pour T2.3 : `scoring.ts` doit juger une réponse en Saisie sur `slots`, pas sur toutes les réponses attendues. Une paire de Q4 est tirée d'autant plus souvent qu'elle a de stations communes (poids par station). Relecture par un sous-agent : tests de propriétés renforcés (numéros de ligne en mot entier, toutes les réponses vraies attendues, pastilles, nombre d'options, ligne imposée), garde-fou si une ligne a trop de terminus pour avoir un leurre. **Questions à Paul** dans « À valider ». Aucune dépendance ajoutée. |
| 2026-12-13 | T2.3 | `src/domain/` : `scoring.ts` (jugement juste, presque, faux en Choix et en Saisie, arrêt à la deuxième erreur, points), `mastery.ts` (+1, +2 en Saisie, −1, poids 4 − niveau, part maîtrisée), `streak.ts` (jour à Paris par `Intl`, série), `session.ts` (questions tirées d'avance selon les quotas du jeu, sans doublon, autre type si un type est épuisé ; fin de partie : maîtrise, record, série, parties jouées). `src/games/` : `terminus.ts`, `correspondances.ts`, `index.ts`. `src/state/` : un seul magasin Zustand enregistré dans `localStorage` (`store.ts`), lu par `settings.ts` et `progress.ts`, avec format, remise en ordre et migrations dans `persisted.ts`. Tests : parties simulées de bout en bout (10 questions sans doublon, les deux jeux, les deux modes, 100 graines), tableau du score, série qui change à minuit à Paris en hiver et en été, réglages qui survivent à un rechargement. **Dépendance ajoutée** : `zustand` 5.1, prévue par architecture.md (état global et persistance). **Écarts, docs mis à jour** : architecture.md (nouveaux fichiers `streak.ts`, `persisted.ts`, `store.ts` ; format Zustand `{ state, version }` au lieu d'un champ `v` ; `records` → `BestScore`) ; jeux.md (échange en « exactement n » = une erreur ; proportions = quotas). Le bouton Jour/Nuit n'est pas encore relié aux réglages : ce sera fait en T3.2. Relecture par un sous-agent : passer sans rien taper sur Q4 en Saisie donnait « presque » (corrigé : faux, jeux.md précisé ; même règle en Choix multiple, où ne rien cocher pour une station à une seule ligne donnait aussi « presque ») ; une partie sans question comptait pour la série (refusée) ; la série reculait si l'horloge revenait en arrière (corrigé) ; architecture.md : plus de champ `v`, progression écrite en fin de partie ; tests ajoutés (tout faux dans les deux jeux et les deux modes, couloir coché en Q3, migration par le magasin). Une partie peut compter moins de 10 questions seulement avec une ligne imposée (Focus ligne, phase 4, qui aura sa propre clé de record) : à traiter en T4.1. **Questions à Paul** dans « À valider ». |
| 2026-12-13 | T3.1 | `src/ui/` : `LinePill` (formes métro, RER, tram), `StationPlate`, `OptionButton`, `PillGrid`, `AnswerSlots`, `TextAnswerField`, `AttemptNotice`, `QuizBar`, `FeedbackPanel`, `GameCard`, `SegmentedControl`, `Sheet` (fenêtre `<dialog>` native), plus `PrimaryButton` (bouton principal, utilisé par plusieurs composants), `labels.ts` (textes communs : « 2,5 pts », « Presque : 4 sur 5 ») et `Announcer` (région unique lue par les lecteurs d'écran). Page `/dev/composants` (`screens/DevComponents.tsx`), chargée à part pour ne pas alourdir le démarrage, livrée aussi en ligne pour que Paul la voie sur son téléphone ; exemples tirés de `network.json`. Vérifiée à 360 × 740 en Jour et en Nuit : rien ne déborde, zones tactiles ≥ 44 px, texte ≥ 13 px. Animations juste/faux et `prefers-reduced-motion` posées dans les composants. **Écarts, design.md mis à jour** : jetons `--scrim` (voile de la feuille) et `--shadow` ; segment « presque » de la `QuizBar`, pastille choisie de la `PillGrid` ; annonces par une région unique (une région `aria-live` créée déjà remplie n'est pas lue) ; « à la deuxième » en toutes lettres (un « e » en exposant ferait moins de 13 px). Formes RER et tram montrées avec une ligne de métro, en attendant T5.1. Reste pour T3.3 : suivi du clavier (`visualViewport`), vibrations. Relecture par un sous-agent : feuille qui ne se rouvrait plus après une fermeture par le navigateur (corrigé), annonces jamais lues (corrigé), ids en double (corrigé par `useId`), libellés RER et tram inventés dans la démo (retirés), indices fixes dans la démo, options corrigées sorties du parcours au clavier (`aria-disabled`), résumé texte de la barre du quiz, retour au toucher, ombres. Écartés : barre de temps non lue (Quiz express, T4.2), plaque en titre (choix de l'écran, T3.3), `text-wrap: balance` absent d'iOS 16.4 (sans danger). **Attend Paul** : essai sur téléphone et choix de dessin, dans « À valider ». Aucune dépendance ajoutée. |
| 2026-12-13 | Contrôle | Le commit de T3.1 avait effacé par erreur toute la section « Journal » de la roadmap (titre, explication et les 13 lignes précédentes) en y collant sa propre ligne. Section remise d'après la version d'avant, ligne T3.1 replacée à la fin. Code de T3.1 relu : rien d'autre à corriger. |
| 2026-12-13 | T3.2 | Accueil (`screens/Home.tsx`, maquette 1) : nom, série du jour (`displayedStreak`), bouton lune/soleil, carte `ProgressMap` (une rangée par ligne, un point par station, colonnes = la plus longue ligne, `progressRows` dans `domain/mastery.ts`), pourcentage, sélecteur de réseau, cartes des jeux construits (Terminus, Correspondances) avec dessins aux couleurs tirées des données (`ui/GameIcons.tsx`, `screens/gameInfo.tsx`). Feuille de lancement (`LaunchSheet`) : explication, record, Réponses Choix/Saisie mémorisé par jeu, « Jouer » vers `/jeu/:id` (écran d'attente `GamePending` jusqu'à T3.3). Réglages (`/reglages`) : réseau, thème Jour/Nuit/Automatique, vibrations, export (menu de partage du téléphone, sinon téléchargement), import (refus des fichiers étrangers, abîmés, trop gros ou plus récents ; confirmation dans la page), réinitialisation avec confirmation. À propos (`/a-propos`) : crédits de donnees.md, ODbL, polices, versions de l'appli (commit Vercel) et des données. Thème mémorisé posé avant le premier affichage (petit script dans `index.html`), suivi du mode du téléphone en Automatique. `hasExtendedLines` (domain/scope), `exportProgress`/`importProgress` (state/persisted), tous testés. **Docs mis à jour** : architecture.md (arborescence, format du fichier de sauvegarde), design.md (écran Réglages et À propos), jeux.md (adresses, arrondi du pourcentage). Vérifié à 360 × 740 en Jour et en Nuit : rien ne déborde, texte ≥ 13 px, réglages et mode de jeu gardés après rechargement, Jour par défaut. Relecture par un sous-agent, corrigés : export sur iPhone (partage de fichier), bouton de thème figé en Automatique, flèche de retour qui empilait l'historique, lecture de fichier sans garde, focus de la confirmation, éclair blanc au chargement en Nuit, titre caché, docs. Écartés : série qui ne change pas si l'accueil reste ouvert passé minuit (se corrige au prochain affichage) ; import d'une version 0 (aucune n'existe) ; RER désactivé mais choisi venant d'un ancien état (impossible aujourd'hui). « Bientôt » de l'écran d'attente et du RER : question posée à Paul. Aucune dépendance ajoutée. |
| 2026-12-13 | Accueil | À la demande de Paul, le bouton lune/soleil quitte l'accueil : le thème se règle seulement dans les Réglages, et la série prend la place en haut à droite. Le bouton reste sur la page `/dev/composants`, pour comparer Jour et Nuit. design.md et jeux.md mis à jour. |
| 2026-12-13 | T3.3 | Partie de quiz (`screens/QuizScreen.tsx`, `/jeu/:id`, maquettes 2, 2 bis et 3) : Choix (propositions de stations ou de pastilles, grille, « Valider · 2 sur 3 », réponse au toucher quand il n'y en a qu'une) et Saisie (cases, bandeau d'erreur, arrêt à la deuxième erreur, « Passer », champ gardé pendant l'explication pour que le clavier reste ouvert), barre du quiz, panneau d'explication, « Quitter ? » par ✕ ou par le bouton retour (`useBlocker`), écran qui suit `visualViewport` (`ui/useKeyboardViewport.ts`) pour rester au-dessus du clavier, vibrations (`ui/vibrate.ts`). Fin de partie (`screens/ResultsScreen.tsx`, même adresse) : score, « Nouveau record », série, questions à revoir avec leur explication, Rejouer, Partager (menu du téléphone, sinon presse-papiers, avec une copie de secours), Accueil ; partie enregistrée une seule fois. Logique pure et testée : `domain/saisie.ts` (entrée tapée : trouvée, fausse avec son message, déjà donnée, inconnue, ambiguë), `domain/share.ts` (texte partagé), `screens/quizStates.ts` (états des propositions, bouton Valider). Écran d'attente `GamePending` supprimé. **Docs mis à jour** : architecture.md (arborescence), design.md (choix de l'écran de partie, écran de fin). Vérifié à 360 × 740 en Jour et en Nuit : parties complètes de Terminus (Choix et Saisie) et de Correspondances (Choix ; Q4 en Saisie couverte par les tests), Rejouer, Quitter, retour arrière, texte ≥ 13 px, rien ne déborde. Pas vérifiable sur le Mac : vrai clavier d'iOS et d'Android, menu de partage. Relecture par un sous-agent, corrigés : impasse quand une partie n'a aucune question, double enregistrement possible, clavier qui se fermait après chaque question, bandeau d'erreur effacé par une bonne réponse, bonne réponse non annoncée, focus de l'écran de fin, partie toute jouée perdue par ✕, focus après « Continuer la partie », partage (`canShare`), message de partage remis à zéro. Écartés : marge du bas (`safe-area`) au-dessus du clavier sur iPhone (34 px au plus, à revoir à l'essai sur téléphone) ; focus après une réponse en Choix (le panneau est annoncé par la région `aria-live`). **Attend Paul** : essai sur téléphone (jalon V1) et questions dans « À valider ». Aucune dépendance ajoutée. |
| 2026-12-13 | T3.4 | Test de bout en bout `tests/partie.spec.ts` (Playwright, site construit servi par `vite preview`, écran de 360 × 740, Chrome du Mac) : partie complète de Terminus en Choix puis Rejouer, de Correspondances en Saisie puis Accueil (partie enregistrée), partie en **mode avion** après une première visite, budgets de temps (premier affichage en « Slow 4G » : 1,4 s pour 2 s ; démarrage d'une partie : 9 ms pour 300 ms), aucune animation avec `prefers-reduced-motion`. Bandeau « Nouvelle version disponible » (`ui/UpdateBanner`, `UpdatePrompt` dans `App.tsx`, `useRegisterSW` de `vite-plugin-pwa`) : hors des adresses `/jeu/…`, recherche d'une nouvelle version à chaque retour au premier plan, annoncé par `Announcer`, place laissée sous le contenu. Budgets de poids vérifiés à chaque `npm run build` (`scripts/check-budgets.ts` : JS initial 115 Ko pour 200, `network.json` 12 Ko pour 150). Contrastes : `styles/contrast.test.ts` (jetons en Jour et en Nuit, pastilles des données). Curseur fixe en animations réduites (`caret-animation`, Chrome seulement). **Dépendance ajoutée** : `@playwright/test` 1.66 (outil de développement, prévu par architecture.md pour le test de bout en bout ; utilise le Chrome du Mac, aucun navigateur téléchargé). **Docs mis à jour** : architecture.md (bandeau, vérification des budgets, précache de `network.json`, arborescence), design.md (`UpdateBanner`, curseur, contrastes), CLAUDE.md et README (`test:e2e`). Vérifié à 360 × 740 en Jour et en Nuit (page `/dev/composants`) : zones de 44 px, texte ≥ 15 px. Travail commencé par une session précédente, laissé non commité, repris et terminé à la demande de Paul. Relecture par un sous-agent, corrigés : bandeau qui cachait le lien « Réglages et À propos », annonce jamais lue (`role="status"` déjà rempli), affirmations trop fortes de design.md (curseur, contrastes), architecture.md (✕, précache), clé de sauvegarde dans le test, tableau du README. Écartés : rechargement d'un **autre** onglet en pleine partie quand on touche « Recharger » ailleurs (cas rare, l'appli installée n'a qu'une fenêtre) ; test des animations lu après la réponse (garde-fou suffisant, à revoir si un faux positif apparaît) ; pas de test e2e du bandeau (demande deux versions du site) ; contrastes non textuels (barre du quiz) hors du périmètre AA texte. **Attend Paul** : essais sur téléphone et questions dans « À valider ». Phase 3 terminée : la routine automatique est mise en pause. |
| 2026-12-13 | T4.1 | Quatre nouveaux types de questions dans `src/domain/questions/` : `stationSuivante.ts` (Q5 : le sens est donné par un terminus, ce qui lève l'ambiguïté des fourches ; on écarte la dernière station avant le terminus et tout pas dont A, B ou C est sur un tronçon à sens unique, car `paths` ne décrit qu'un sens des boucles de la 10 et de la 7bis), `intrus.ts` (Q6, à moins de 800 m de la ligne, jamais relié à elle par un couloir, Choix seulement), `plusGrosseCorrespondance.ts` (Q7, seulement si le maximum est unique : pas de Q7 sur la 3bis, la 6, la 11, la 12 et la 13), `nombreDeStations.ts` (Q8, fourchettes de 5 alignées sur les multiples de 5, Choix seulement). `src/domain/geo.ts` (distance à vol d'oiseau). Jeu **Focus ligne** (`src/games/focusLigne.ts`) : 1 Q1, 3 Q5, 2 Q6, 1 Q7, 2 Q3, 1 Q4 ou Q8 ; dans Q4 la ligne choisie est nommée en premier. Moteur : une part peut avoir des types de rechange (`or`), un jeu peut porter sur une ligne (`perLine`, record « focus:M7 »). Nouveau sujet `line` sans maîtrise (Q8). Interface : carte Focus ligne sur l'accueil (pastille de « Ma ligne »), choix de la ligne dans la feuille de lancement (« Ma ligne » en premier, mémorisée au toucher de « Jouer »), record par ligne, écran de fin « Focus ligne 7 » avec « Tu maîtrises k des n stations de la 7 ». Tests : propriétés des 4 nouveaux types (1 000 tirages), aucun pas de Q5 sur les boucles, fourche de la 7, Q7 seulement si le maximum est unique, parties de Focus ligne de 10 questions sur chaque ligne dans les deux modes, répartition exacte sur la 7, record par ligne, « Ma ligne » qui survit au rechargement. Vérifié à 360 × 740 en Jour et en Nuit (feuille de lancement, parties en Choix et en Saisie, écran de fin) : texte ≥ 13 px, rien ne déborde. **Écarts, docs mis à jour** : jeux.md (sujets de maîtrise de Q5 à Q8, leurres de secours de Q5, fourchettes de Q8, remplacements et feuille de lancement de Focus ligne) ; architecture.md (`geo.ts`, `typeModes`, sujet `line`, `GameConfig.or` et `perLine`). Le bouton « Jouer La ligne {L} » de l'écran de fin attendra T4.4 (pas de bouton vers un jeu absent). Relecture par un sous-agent, corrigés : la même Q5 pouvait revenir dans une partie avec l'autre terminus d'une fourche (clé = ligne, A et B) ; « Ma ligne » n'était pas présélectionnée si on avait ouvert un autre jeu avant (feuille remise à zéro à chaque ouverture) ; intrus tiré parmi des stations trop lointaines ; deux stations d'avant à une fourche qui prenaient la place des autres leurres ; doc de Q8 en Saisie (la part donne une Q4). Écartés : deux Q5 d'une partie qui ont la même réponse dans les deux sens (ni interdit ni ambigu, rejoint la question T3.3 posée à Paul) ; sur la 7bis, la bonne fourchette de Q8 est toujours « 5 à 9 », la première (conséquence de la règle « à partir de 5 », question à Paul). **Attend Paul** : essai sur téléphone et choix dans « À valider ». Aucune dépendance ajoutée. |
| 2026-12-14 | T4.2 | À la demande de Paul (« on continue pour les 2 sous-parties suivantes »). **Quiz express** (`src/games/quizExpress.ts`) : Q1 à Q7 mélangées sur toutes les lignes, 60 secondes, réserve de 60 questions. Moteur (`domain/session.ts`) : `timeLimit` et `scoring: 'count'` dans `GameConfig` (une bonne réponse vaut 1, « presque » 0), `timeLeftMs` (chrono sur l'heure réelle, donc juste même après un passage en arrière-plan ; une horloge réglée en arrière ne rend pas plus de 60 s), `stopSession` (la question en cours est retirée à la fin du temps). Écran : barre de temps à la place des segments et secondes restantes (`QuizBar`), recalcul toutes les 100 ms et au retour au premier plan, états affichés 700 ms puis question suivante sans panneau, fin du temps même si la feuille « Quitter ? » est ouverte. Fin : « 12 bonnes réponses », « Tes réponses » avec toutes les questions et leur résultat écrit, texte partagé « 12 bonnes réponses en 60 s ». Carte de l'accueil (chronomètre, aiguille à la couleur d'une ligne des données), record « 12 bonnes réponses » dans la feuille de lancement. Tests : chrono (heure simulée, arrière-plan, horloge qui recule), score sans demi-point, fin du temps qui enregistre la partie, mélange des types ; test de bout en bout avec une horloge simulée qui saute de 40 s puis 25 s. **Docs mis à jour** : jeux.md (parts, chrono en arrière-plan, fin, texte partagé), architecture.md, design.md (`QuizBar`). Aucune dépendance ajoutée. **Attend Paul** : essai sur téléphone et choix dans « À valider ». |
| 2026-12-14 | T4.3 | `src/domain/lineLayout.ts` : mise en page pure d'un plan (tronc commun puis fourche, branches qui se rejoignent, boucle à sens unique depuis `paths` et `oneWay`), testée sur les 16 lignes (chaque station une fois), avec la 7, la 13, la 10 et la 7bis vérifiées une à une. `src/ui/LineDiagram.tsx` (maquette 4) : trait de 6 px, cercles de 14 px, terminus de 18 px contournés d'encre, cases vides de 55 à 85 % selon la longueur du nom, surbrillance de 1,5 s à la couleur de la ligne avec « tapé « … » ✓ », défilement jusqu'à la station trouvée (ou déjà trouvée), ligne « ↑ 19 stations plus haut, 10 trouvées » posée par-dessus quand on a défilé, stations révélées en gris (« Je sèche »). Page `/dev/composants` : section LineDiagram avec les 16 lignes, en « Tout », « En partie » (« Trouver une station ») et « Je sèche ». Vérifié à 360 × 740 en Jour et en Nuit sur la 7, la 13, la 10 et la 7bis. **Écart, design.md précisé** : dessin de la boucle (deux colonnes avec flèche, comme une fourche qui se referme), plan qui défile dans sa propre boîte. Plus de deux branches (RER) : une colonne par chemin, à revoir en T5.2. Aucune dépendance ajoutée. **Attend Paul** : regarder la démo sur téléphone. |
| 2026-12-14 | T4.5 | **Nouvelle tâche, à la demande de Paul** (« quiz du jour », carte blanche sur le contenu), faite avant T4.4. Règles écrites d'abord dans jeux.md (« 6. Défi du jour ») et la tâche ajoutée à la roadmap ; l'idée « Défi du jour » des « Idées pour plus tard » devient « comparer le défi dans le classement » (phase 6). `src/domain/daily.ts` (graine FNV-1a de la date à Paris, « 14 décembre »), `src/games/defiDuJour.ts` (Q2, Q3, Q4, Q5, Q6 dans cet ordre). Moteur : `GameConfig.daily` (ordre fixe, poids égaux pour que le défi ne dépende pas du joueur, pas de record), `Session.day`, `progress.daily` (jour, réponses, score ; remis en ordre à la relecture), `replayAnswers` (revoir l'écran de fin). Écrans : carte en tête de l'accueil (« Fait : 4,5 / 5 · nouveau défi demain »), feuille de lancement (« Pas encore joué aujourd'hui » ou « Revoir mes réponses »), partie toujours en Choix sur le Métro, fin « Défi du 14 décembre » sans « Rejouer » (Partager devient le bouton principal), « Nouveau défi demain. ». Tests : même défi pour deux joueurs de maîtrises différentes, autre défi le lendemain, 365 jours d'affilée avec les 5 types dans l'ordre, pas de record, réponses rejouées, défi enregistré abîmé écarté. Vérifié à 360 × 740 : partie, carte, écran revu. Relecture par un sous-agent (T4.2, T4.3 et T4.5 ensemble), corrigés : un défi revu après une mise à jour des données dans la journée aurait jugé les réponses sur d'autres questions (les clés des questions sont maintenant gardées et comparées) ; on pouvait voir les réponses, quitter et recommencer le défi (chaque réponse est désormais gardée tout de suite, et le défi reprend là où on l'a laissé : écart, architecture.md précisé) ; Quiz express : une horloge qui recule rendait du temps en cours de partie (on garde l'heure la plus avancée), « 3 pts » dans la barre (devient « 3 justes »), « Partager » sans aucune réponse (masqué) ; plan de ligne : ligne « ↑ … plus haut » recalculée après chaque affichage, terminus du haut dans une fourche sans tronc (RER) ; docs (nombre de jeux, « Rejouer », carte du défi). Écartés : deux téléphones à des versions différentes de l'appli peuvent avoir deux défis (limite écrite dans jeux.md) ; tris par distance qui pourraient différer d'un navigateur à l'autre (écart de calcul infime, jamais observé) ; focus du champ après la pause de 700 ms du Quiz express en Saisie (sur iPhone, le clavier peut se fermer quand une grille précède une question à champ : à voir à l'essai) ; accueil resté ouvert après minuit (se corrige au prochain affichage, comme la série) ; réinitialiser la progression rend le défi rejouable (c'est le but d'une remise à zéro). Aucune dépendance ajoutée. **Attend Paul** : nom et choix dans « À valider ». |
| 2026-12-14 | T4.4 | Jeu **La ligne**. `src/domain/lineGame.ts` (testé) : validation automatique d'un nom ou alias exact d'une station à trouver (sauf si une autre station de la ligne commence par ce texte), reconnaissance à la touche Entrée parmi tout le périmètre (« Mairie d'Issy » sur la 7 est « pas sur cette ligne », pas une faute pour Mairie d'Ivry), retours « Déjà trouvée », « Pas sur cette ligne : Gare du Nord n'est pas sur la 7 (lignes 4 et 5). », « Station inconnue », « Plusieurs stations », « Nom incomplet » ; « Je sèche » ; record par ligne (`ligne:M7`, trouvées puis temps, `BestScore.timeMs` remis en ordre à la relecture) ; maîtrise +2 par station trouvée, −1 par station révélée ; texte partagé. Écran `/ligne/:lineId` (`LineGameScreen`, maquette 4) : ✕, pastille, « Ligne 7 », compteur, chrono sur l'heure réelle, « Je sèche » (avec confirmation), plan `LineDiagram` qui défile jusqu'à la station trouvée, champ au-dessus du clavier ; écran de fin avec le plan entier, stations révélées en gris. Feuille de lancement : choix de la ligne (« Ma ligne » en premier), record de la ligne choisie et sous chaque pastille (`PillGrid.captions`). Carte « La ligne · Expert » sur l'accueil (`LineIcon`). Bouton « Jouer La ligne 7 » en fin de Focus ligne. `GameId` comprend `la-ligne` (réglages), qui n'est pas un jeu du moteur (`isQuizGame`) ; partage extrait dans `ui/shareResult.ts`. Tests : les 38 stations de la 7 avec fautes et sans accents, chaque ligne finie en tapant ses noms (boucles comprises), retours, « Je sèche », record, maîtrise, persistance. Vérifié à 360 × 740 en Jour et en Nuit (feuille, partie, fin). **Écarts, docs mis à jour** : jeux.md (choix de la ligne dans la feuille de lancement au lieu d'un écran à part, validation automatique, reconnaissance parmi le périmètre, confirmation de « Je sèche », maîtrise +2, écran de fin, texte partagé sans carrés, bouton de Focus ligne), architecture.md (`lineGame.ts`, `timeMs`, `LINE_GAME_ID`, `shareResult`), design.md (record sous la pastille). Relecture par un sous-agent, corrigés : le champ était recréé à chaque « Déjà trouvée » (perte du focus, clavier fermé) ; « Plusieurs stations » pour un mot d'un seul nom (« aragon » → « Nom incomplet ») ; la navigation bloquée n'était pas oubliée en finissant par « Je sèche » ; le chrono redessinait tout l'écran 4 fois par seconde ; « stations de le RER A » (aussi dans Focus ligne) ; anneau de focus des pastilles déformé par la légende ; contradiction de jeux.md sur les fautes de frappe. Écartés : partie « Je sèche » sans station qui garde la série (question posée à Paul) ; composition du clavier Android (à vérifier sur téléphone, noté pour Paul). Aucune dépendance ajoutée. **Attend Paul** : essai sur téléphone et choix dans « À valider ». |
| 2026-12-14 | T4.5 (accueil) | À la demande de Paul (« mets plus en valeur le défi du jour ») : quatre maquettes proposées, **variante A choisie** (grande plaque bleue sous l'en-tête). Règles et dessin écrits d'abord dans jeux.md et design.md. `src/screens/DailyPlate.tsx` : trois états (à jouer, en cours « 2 réponses sur 5 » avec « Reprendre le défi », fait avec score, carrés ✓ ½ ✕, Partager, Revoir et « Nouveau défi dans 9 h 12 ») ; le défi quitte la liste des jeux et sa feuille de lancement (code retiré). `domain/daily.ts` : `msUntilParisMidnight` (instant exact du prochain minuit à Paris, juste les jours de changement d'heure, testé le 29 mars et le 25 octobre), `countdownLabel`. `dailySession` déplacé dans `games/defiDuJour.ts`. Jetons `--plate-ok` et `--plate-ko` (contrastes testés). Fait pendant que la routine faisait T4.4, sans toucher aux mêmes fichiers (attente de son commit). Vérifié à 360 × 740 en Jour et en Nuit dans les trois états. Relecture par un sous-agent, corrigés : plaque figée sur la veille après minuit (horloge propre), contour du focus invisible sur le bleu, docs contradictoires (ancienne carte du défi), compte à rebours faux d'une heure les jours de changement d'heure, carrés lisibles par la couleur seule (signes ✓ ½ ✕ et résumé pour lecteurs d'écran), défi en cours non rejouable qui recommençait à zéro (message), ligne vide dans le texte partagé sans carrés, titre `h2`, tirage refait à chaque affichage (`useMemo`). Aucune dépendance ajoutée. **Attend Paul** : la plaque sur son téléphone. |
| 2026-12-14 | T5.1 | RER A à E et trams T1 à T14 dans `network.json` (36 lignes, 766 stations, 30,5 Ko compressé), `config.json` avec `rer` et `tram` en `etendu`. **Script** (`build-network.ts`, `order.ts`, `gtfs.ts`) : deux zones au même nom à moins de 500 m forment une station (Aéroport d'Orly, 14 et T7), homonymes lointains départagés par le nouveau `homonymes.json` (Malesherbes, Saint-Fargeau du RER D) ; position tirée des quais du métro quand il y passe ; au RER et au tram, trajets déviés écartés avec avertissement (4 RER E par Vaires – Torcy), au métro toujours une erreur ; au RER, gares sautées par les trains directs remises dans les chemins, plusieurs chemins par paire de terminus, pas de sens unique ; une séquence qui finit au milieu d'une autre est reprise si elle seule dessert une station (RER C par Ablon). **Overrides** : ~80 noms d'affichage du RER et du tram (« – » entre les parties d'un nom), 11 couloirs confirmés par `transfers.txt`. **Vérités** (`check-network.ts`) : lignes étendues, terminus des RER A, B, E, T3a, T3b, fourches de RER C, RER E, T4, T8, lignes de Nation, Châtelet – Les Halles, Gare du Nord, La Défense, Aéroport d'Orly ; pas maximal de 12 km au RER. Le métro de `network.json` est identique à avant (lignes, noms, positions), sauf 8 alias perdus (règle d'unicité sur tout le réseau, question à Paul). **Écarts, donnees.md mis à jour d'abord** : fusion de zones, `homonymes.json`, trajets déviés, méthode du RER, 12 km. Le réglage « + RER et tram » reste **grisé** jusqu'à T5.2 (`src/screens/extendedScope.ts`) ; tests de l'interface étendue restreints au métro ou au faux RER en attendant T5.2 (consignes ajoutées à la tâche T5.2). Test de bout en bout : premier affichage 1,6 s en 4G (budget 2 s). Vérifié à 360 × 740 : accueil inchangé, « + RER et tram » grisé, défi revu sans erreur (rien de nouveau à l'écran, Nuit non revue). Relecture par un sous-agent, corrigés : écarts non tracés (tâche T5.2 complétée), garde-fous du métro rendus (un parcours par sens, arrêt inconnu), noms incohérents ou mal accentués (« – Ville », « L'Île-Saint-Denis », « Cœur d'Orly », « Pierre de Geyter »…), colonne « fourche » trompeuse du rapport au RER, nom brut dans un avertissement, commentaire et doc à harmoniser. Écartés : import d'une sauvegarde « + RER et tram » (cas limite, noté pour T5.2) ; parenthèses des homonymes (question à Paul). **Attend Paul** : relire le rapport des branches du RER, et les questions dans « À valider ». Aucune dépendance ajoutée. |
| 2026-12-14 | T5.2 | Interface « + RER et tram », réglage **activé** sur l'accueil et dans les Réglages (`extendedScope.ts` supprimé plutôt que de garder un drapeau à vrai : retour à `hasExtendedLines`). **Pastilles** : formes déjà prêtes ; pilule du tram au moins 1,3 fois plus large que haute ; texte noir sur RER A, RER B, T6, T9, T14 (nouveau `scripts/colors.ts`, testé : le script remplace un texte IDFM sous 4,5 de contraste et le signale dans le rapport ; `network.json` régénéré, seules ces 5 couleurs changent). **PillGrid** : une section par mode (Métro, RER, Tram) sous un titre, quand la grille mêle plusieurs modes. **Plan de ligne** : `lineLayout.ts` ajoute l'arborescence (plus long chemin, puis branches en retrait sous leur gare d'embranchement, `rejoins` pour celles qui retrouvent la ligne), utilisée quand la mise en page simple ne tient pas (RER A à D ; le RER E reste une fourche) ; `LineDiagram` la dessine (coude arrondi, « depuis … » pour une deuxième branche de la même gare, terminus de passage sans coupure du trait, positions mesurées par `getBoundingClientRect`). **ProgressMap** : colonnes limitées à la plus longue ligne du métro, calculée depuis les données. Nom des jeux par ligne : « La ligne RER D », « Focus ligne RER A » (`lineTag`). Page `/dev/composants` : pastilles et plans de toutes les lignes. **Tests rendus** : plan de chaque ligne (RER compris, voisins vérifiés), contrastes de toutes les pastilles, générateurs sur le vrai RER et tram (faux RER `withRer` retiré ; sujets exhaustifs et ligne imposée en étendu), parties complètes de chaque jeu en étendu (sauf le défi, qui reste sur le Métro), La ligne finie sur chaque ligne du réseau. Sauvegarde importée : seule la progression est exportée, elle est acceptée et le réglage n'en dépend pas (vérifié). **Écarts, docs mis à jour d'abord** : design.md (texte des pastilles, pilule, sections, arborescence, ProgressMap), donnees.md (étape 2), jeux.md (« Focus ligne RER A »), architecture.md. Vérifié à 360 × 740 en Jour et en Nuit : accueil, feuille de La ligne, partie de La ligne sur le RER D et sa fin, Correspondances en étendu, plans du RER C et D. Relecture par un sous-agent, corrigés : deux branches d'une même gare qui semblaient se suivre (RER D à Corbeil-Essonnes), coin du coude couvert, commentaires périmés, test qui ne vérifiait rien (remplacé par « chaque trait relie deux gares voisines »), 38 écrit en dur, « Ligne A » dans le rapport, architecture.md. Écartés : angle vif quand la dernière branche part de la dernière gare (rare, à peine visible) ; pointillé « ↑ … plus haut » qui peut tomber à côté du trait dans une branche (sans gêne de lecture) ; `lineTag` à côté des fonctions de `wording.ts` (celles-ci prennent une ligne entière et un article, rangement à faire plus tard) ; hauteur de la carte de progression et défilement de la feuille de lancement en étendu (questions à Paul). Question T5.1 sur les surnoms perdus en mode Métro : toujours ouverte, rien changé. Aucune dépendance ajoutée. **Attend Paul** : essai sur téléphone et choix dans « À valider ». |
