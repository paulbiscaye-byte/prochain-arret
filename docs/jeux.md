# Les jeux

Référence visuelle : [maquette.html](maquette.html). Les données utilisées sont décrites dans [donnees.md](donnees.md).

## Vue d'ensemble

| Jeu | Mécanique | Réponse | Niveau | Phase |
|---|---|---|---|---|
| **Terminus** | Moteur de questions | Choix ou Saisie | Débutant | V1 |
| **Correspondances** | Moteur de questions | Choix ou Saisie | Moyen | V1 |
| **Focus ligne** | Moteur de questions, filtré sur une ligne | Choix ou Saisie | Moyen | Phase 4 |
| **Quiz express** | Moteur de questions, 60 secondes | Choix ou Saisie | Mixte | Phase 4 |
| **La ligne** | Saisie libre sur un plan de ligne | On tape | Expert | Phase 4 |
| **Défi du jour** | Moteur de questions, les mêmes pour tout le monde chaque jour | Choix | Chaque jour | Phase 4 (T4.5) |

Tous les jeux sauf La ligne sont des **réglages du même moteur** : quels types de questions, dans quelles proportions, sur quelles lignes, avec ou sans chrono. Ajouter un jeu de ce genre revient à écrire une configuration (voir `src/games/` dans [architecture.md](architecture.md)).

---

## Concepts communs

### Périmètre du réseau

Un réglage global, mémorisé sur le téléphone, s'applique à tous les jeux :

- **Métro** (par défaut) : les lignes 1 à 14, 3bis et 7bis, plus les nouvelles lignes en service (voir [donnees.md](donnees.md#lignes-incluses)).
- **+ RER et tram** : on ajoute le RER A à E et les trams T1 à T14 (phase 5).

Avec « Métro », tout ce qui n'est pas du métro est ignoré : une station ne compte que ses lignes de métro, les leurres sont des stations de métro, etc.

### Partie

- Une partie de quiz compte **10 questions** (sauf Quiz express, qui dure 60 secondes).
- Une même question n'apparaît jamais deux fois dans une partie.
- On peut quitter avec ✕. Si la partie est en cours, on demande confirmation : « Quitter ? Cette partie ne sera pas comptée. »
- Une partie terminée compte pour la série de jours et pour la maîtrise.

### Lancement d'un jeu

Toucher un jeu sur l'accueil ouvre une **feuille de lancement**, qui monte du bas :

- le nom du jeu, une phrase d'explication et le record ;
- les réglages du jeu, **mémorisés par jeu** :
  - **Réponses** : `Choix` (par défaut) ou `Saisie`, pour les quatre jeux de quiz ;
  - **Ligne**, pour Focus ligne et La ligne : une grille de pastilles avec « Ma ligne » en premier ;
- le bouton **Jouer**.

Bouton « Rejouer » de l'écran de fin : la partie relance directement avec les mêmes réglages, sans repasser par la feuille.

### Mode de réponse : Choix ou Saisie

- **Choix** (par défaut) : on touche une ou plusieurs propositions. C'est le mode « une main ».
- **Saisie** : aucune proposition, on tape la réponse. C'est plus dur et on apprend davantage. La tolérance est la même que dans La ligne (voir [Saisie et validation](#5-la-ligne-phase-4)).

Ce que devient chaque type de question en Saisie :

| Réponse attendue | Types | En Saisie |
|---|---|---|
| Une ou plusieurs **stations** | Q1, Q4, Q5, Q7 | Champ de saisie. Pour Q1, une case par terminus, remplie dans l'ordre où on les trouve (maquette 2 bis). |
| Une **ligne** | Q2 | La grille de toutes les pastilles du périmètre au lieu de 4 propositions. |
| Plusieurs **lignes** | Q3 | Inchangé : la grille complète ne donne déjà aucun indice. |
| Un choix parmi des propositions | Q6 (intrus), Q8 (fourchettes) | Pas de sens en Saisie : remplacés par un autre type du jeu. |

Règles propres à la Saisie :

- **Les candidats** pour reconnaître une entrée sont les stations du périmètre. On peut ainsi expliquer une erreur : « Porte de la Villette est bien sur la 7, mais pas au bout. »
- **Une station réelle mais fausse** compte comme une erreur. **Une entrée qui n'est aucune station** ne compte pas (« Station inconnue »).
- **La question s'arrête à la deuxième erreur**, ou quand toutes les réponses sont trouvées. « Passer » l'abandonne.
- **Score** : même logique qu'en Choix. Juste = tout trouvé sans erreur. Presque = tout trouvé avec une erreur, ou un seul oubli sans erreur à condition d'avoir trouvé au moins une réponse (passer une question à une seule réponse, comme Q4, est faux). Sinon faux.
- **Maîtrise** : une bonne réponse en Saisie vaut **+2** au lieu de +1.

### Score

| Format de réponse | Juste | « Presque » | Faux |
|---|---|---|---|
| Choix unique | 1 pt | — | 0 |
| Choix multiple (terminus, lignes d'une station) | 1 pt si l'ensemble est exact | 0,5 pt s'il y a exactement une erreur (un oubli **ou** un en trop) et au moins une bonne réponse | 0 |

- **Quand il faut toucher exactement n propositions** (Q1, Q2 à plusieurs lignes), une proposition fausse prend forcément la place d'une juste : cet échange compte pour **une** erreur, donc « presque ».
- **Proportions d'un jeu** (70 % et 30 %) : ce sont des quotas, arrondis au plus fort reste. Une partie de Terminus a toujours 7 Q1 et 3 Q2, dans un ordre mélangé. Si un type n'a plus de question sûre, la session prend un autre type du jeu.
- Le score d'une partie est sur 10 et s'affiche avec les demi-points : « 7,5 / 10 ».
- On garde le **meilleur score** de chaque jeu, et pour Focus ligne de chaque ligne.

### Après chaque réponse

1. Chaque option prend son état : **trouvée** (✓ vert), **oubliée** (contour pointillé rouge, « ! »), **en trop** (✕ rouge, estompée), **hors sujet** (très estompée).
2. Un panneau d'explication apparaît en bas, avec un titre (« Juste ! », « Presque : 4 sur 5 », « Raté ») et une phrase qui donne **toute** la réponse. Chaque type de question a son modèle de phrase (voir le catalogue).
3. On passe à la suite avec le bouton « Question suivante ». Pas de passage automatique, sauf dans Quiz express.

### Maîtrise et progression

Le but est d'afficher « 48 % du métro maîtrisé » et de reposer en priorité ce qu'on connaît mal.

- **Niveau de maîtrise** de 0 à 3, suivi pour chaque **station** et pour les **terminus de chaque ligne**.
- **Bonne réponse** sur une question dont la station ou la ligne est le sujet : +1 (+2 en mode Saisie), au maximum 3. **Mauvaise réponse** : −1, au minimum 0. « Presque » : pas de changement.
- Dans La ligne, une station trouvée compte comme une bonne réponse. Une station révélée par « Je sèche » compte comme une erreur.
- Une station est **maîtrisée** à partir du niveau 2.
- **Pourcentage affiché** = stations maîtrisées / stations distinctes du périmètre, arrondi vers le bas (100 % seulement quand tout est maîtrisé).
- **Carte de progression** : une rangée par ligne et un point par station, dans l'ordre de la ligne. Le point est coloré si la station est maîtrisée. Une station sur plusieurs lignes apparaît dans chaque rangée, avec le même état.
- **Choix des questions** : chaque sujet candidat a un poids de `4 − niveau`. Les sujets mal connus reviennent donc quatre fois plus souvent que les sujets maîtrisés.

### Série

- Nombre de jours consécutifs avec au moins une partie terminée, tous jeux confondus.
- La journée change à minuit, heure de Paris.
- Elle est affichée sur l'accueil et sur l'écran de fin.

### Fin de partie

- Le score en grand, et un badge « Nouveau record » si c'est le cas.
- La série de jours.
- La liste des questions ratées, chacune avec sa bonne réponse.
- Les boutons **Rejouer**, **Partager** et **Accueil** (sans « Rejouer » pour le Défi du jour ; sans « Partager » pour un Quiz express sans aucune réponse).
- Le texte partagé suit ce format (on copie dans le presse-papiers, ou on ouvre le menu de partage du téléphone s'il existe) :

```
Prochain arrêt · Terminus
8,5/10 · série de 5 jours
🟩🟩🟨🟩🟥🟩🟩🟩🟩🟩
https://<adresse du jeu>
```

🟩 = juste, 🟨 = presque, 🟥 = faux. C'est le seul endroit où on utilise des emojis.

### Règle des correspondances

C'est la règle « voyageur », formulée pour qu'il n'y ait jamais d'ambiguïté :

- **Réponse attendue** : les lignes qui **s'arrêtent à la station elle-même** (même zone de correspondance dans les données IDFM).
- **Lignes accessibles par un couloir** vers une station voisine (exemple : Châtelet et Châtelet – Les Halles) : **acceptées sans être exigées**. Les sélectionner n'est pas une erreur. Ne pas les sélectionner non plus.
- L'explication les mentionne toujours, par exemple : « Châtelet : lignes 1, 4, 7, 11 et 14. Par un couloir, tu rejoins aussi le RER A, B et D à Châtelet – Les Halles. »
- La liste des couloirs est tenue à la main dans `data/overrides/couloirs.json` (voir [donnees.md](donnees.md#correspondances-et-couloirs)).

---

## Catalogue des types de questions

Chaque type est un générateur qui reçoit le réseau (filtré sur le périmètre), un générateur aléatoire et éventuellement une ligne imposée. Il renvoie une question complète : énoncé, options, réponses acceptées, explication.

**Règle commune** : si un générateur ne peut pas garantir une réponse sans ambiguïté pour un sujet, il **saute ce sujet**. Il ne pose jamais une question douteuse.

### Q1 · `terminus-de-ligne`

- **Énoncé** : « Quels sont les terminus de la ligne {L} ? »
- **Sous-titre** : « {n} terminus à trouver ». Si la ligne a un embranchement : « … la ligne se sépare en deux après {station de l'embranchement} ».
- **Réponse en Choix** : choix multiple parmi 6 options. Il faut sélectionner exactement n options : le bouton « Valider · k sur n » ne s'active qu'à k = n.
- **Réponse en Saisie** : n cases vides et un champ de saisie (maquette 2 bis). Si on tape une station de la ligne qui n'est pas un terminus, le message est « {X} est bien sur la {L}, mais pas au bout ». Si on tape un ancien terminus : « {X} était le terminus jusqu'en {année} ».
- **Leurres**, dans cet ordre de préférence :
  1. Les anciens terminus de la ligne (`anciens-terminus.json`).
  2. Des stations de la ligne proches d'un terminus (2e ou 3e station en partant d'un bout).
  3. Des terminus d'autres lignes.
- **Explication** : « La ligne {L} va de {T1} à {T2} » ou « … de {T1} à {T2} et {T3} ». Si un leurre était un ancien terminus : « {X} était le terminus jusqu'en {année}. »
- **Sujet pour la maîtrise** : les terminus de la ligne {L}.

### Q2 · `ligne-du-terminus`

- **Énoncé** : « {Station} est le terminus de quelle ligne ? »
- **Réponse** : choix unique parmi 4 pastilles.
- **Cas particulier** : si la station est terminus de plusieurs lignes (Nation pour la 2 et la 6), la question devient « {Station} est le terminus de quelles lignes ? », en choix multiple. Sous-titre : « {n} lignes à trouver. »
- **Leurres** : d'autres lignes qui passent par la station sans y finir, sinon des lignes voisines (qui croisent la ligne attendue), sinon n'importe quelle autre ligne.
- **Explication** : « {Station} est le terminus de la ligne {L}, qui va jusqu'à {autre terminus}. » Avec plusieurs lignes : « Nation est le terminus de 2 lignes : la 2, qui va jusqu'à Porte Dauphine et la 6, qui va jusqu'à Charles de Gaulle – Étoile. »

### Q3 · `lignes-de-station`

- **Énoncé** : plaque de station « {Station} », puis « Quelles lignes s'arrêtent ici ? »
- **Réponse** : grille de toutes les pastilles du périmètre (16 en métro), sélection multiple, puis « Valider ».
- **Sujets** : 80 % de stations desservies par au moins 2 lignes, 20 % de stations à une seule ligne.
- **Règle** : voir [Règle des correspondances](#règle-des-correspondances).
- **Explication** : « {Station} : lignes {liste}. » Plus la mention des couloirs s'il y en a.

### Q4 · `station-entre-lignes`

- **Énoncé** : « Quelle station relie la ligne {A} et la ligne {B} ? »
- **Réponse** : choix unique parmi 4 stations.
- **Génération** : seulement les paires de lignes qui ont **au moins une** station commune. Si elles en ont plusieurs, une seule figure dans les options : les 3 autres options ne doivent relier **pas** A et B.
- **Leurres** : des stations de A ou de B (mais pas des deux), de préférence des correspondances avec d'autres lignes. Jamais une station reliée à l'autre ligne par un couloir (La Chapelle pour la 2 et la 4, par exemple).
- **En Saisie** : toute station qui relie A et B est juste.
- **Explication** : « {Station} relie la {A} et la {B}. » Si d'autres stations relient aussi les deux lignes : « Elles se croisent aussi à {autres}. »
- **Exemple de vérification** : la 4 et la 12 se croisent à Marcadet – Poissonniers **et** à Montparnasse – Bienvenüe.

### Q5 · `station-suivante` (phase 4)

- **Énoncé** : « Ligne {L}, direction {Terminus} : après {A}, quelle est la station suivante ? »
- **Réponse** : choix unique parmi 4 stations.
- **Génération** : le sens est toujours donné par un terminus. Avant un embranchement, on choisit un terminus qui lève l'ambiguïté. On exclut les tronçons à sens unique (la boucle de la 7bis, la boucle d'Auteuil de la 10) et la dernière station avant le terminus.
- **Leurres** : la station précédente, la station à deux arrêts, une station d'une autre branche. S'il en manque (la 3bis n'a que 4 stations) : d'autres stations de la ligne, puis les stations les plus proches de A.
- **Explication** : « Direction {T} : {A} → {B} → {C}. »
- **Sujet pour la maîtrise** : la station B (la réponse).

### Q6 · `intrus` (phase 4)

- **Énoncé** : « Laquelle de ces stations n'est pas sur la ligne {L} ? »
- **Réponse** : choix unique parmi 4 : 3 stations de la ligne et 1 intrus.
- **Intrus** : une station géographiquement proche de la ligne (à moins de 800 m d'une de ses stations) mais qui n'y est pas. Jamais une station reliée à la ligne par un couloir (douteux). Les 3 stations de la ligne sont tirées parmi les 6 les plus proches de l'intrus.
- **Explication** : « {Intrus} est sur la ligne {M}, pas sur la {L}. » (« sur les lignes 8 et 9 » s'il en a plusieurs).
- **Sujet pour la maîtrise** : l'intrus.

### Q7 · `plus-grosse-correspondance` (phase 4)

- **Énoncé** : « Sur la ligne {L}, quelle station a le plus de correspondances ? »
- **Réponse** : choix unique parmi 4 stations de la ligne.
- **Génération** : seulement si le maximum est **unique**. On compte les lignes du périmètre qui s'arrêtent à la station, couloirs exclus.
- **Leurres** : d'autres stations de la ligne, de préférence des correspondances.
- **Explication** : « {Station}, avec {n} lignes : {liste}. »
- **Sujet pour la maîtrise** : la station.

### Q8 · `nombre-de-stations` (phase 4, rare)

- **Énoncé** : « Combien de stations compte la ligne {L} ? »
- **Réponse** : 4 fourchettes de 5, dont une contient la bonne réponse (exemple : « 20 à 24 »).
- **Définition** : les stations distinctes de la ligne, toutes branches comprises.
- **Fourchettes** : alignées sur les multiples de 5 (« 35 à 39 »), à partir de 5. Une ligne de moins de 5 stations (3bis) n'a pas de Q8.
- **Explication** : « La ligne {L} compte {n} stations », plus « , toutes branches comprises » si elle a un embranchement.
- **Fréquence** : au plus 1 par partie, et seulement dans Focus ligne.
- **Maîtrise** : aucune. La question porte sur la ligne entière, qui n'a pas de niveau de maîtrise.

### Idées pour plus tard (hors V1)

- `ordre` : remettre 4 stations consécutives dans l'ordre.
- `trajet` : aller de A à B avec le moins de changements possible.
- `carte` : placer une station sur un plan stylisé.
- `trace` : reconnaître une ligne à son tracé.

---

## Les jeux un par un

### 1. Terminus (V1)

- **Contenu** : 70 % de Q1, 30 % de Q2, sur toutes les lignes du périmètre.
- **Écran** : écran 2 de la maquette en Choix, écran 2 bis en Saisie.
- **Note de conception** : en métro, il n'y a qu'une trentaine de terminus. Le jeu se maîtrise vite, et c'est voulu : c'est l'échauffement du niveau débutant. Le mode « + RER et tram » le rend nettement plus dur.

### 2. Correspondances (V1)

- **Contenu** : 70 % de Q3, 30 % de Q4.
- **Écran** : écran 3 de la maquette, qui montre l'état après validation.
- **Grille de pastilles** : 4 colonnes, dans l'ordre 1, 2, 3, 3bis, 4… 14, 7bis à sa place après la 7. En mode étendu, on ajoute une section RER et une section tram sous le métro, avec un titre de section.

### 3. Focus ligne (phase 4)

- **Départ** : écran de choix de ligne, avec une grille de pastilles. « Ma ligne », la dernière ligne choisie, est mise en avant en premier.
- **Contenu** : 10 questions qui portent toutes sur la ligne choisie, dans cette répartition :
  - 1 Q1 ;
  - 3 Q5 ;
  - 2 Q6 ;
  - 1 Q7, remplacée par un Q5 si elle n'est pas générable ;
  - 2 Q3 sur des stations de la ligne ;
  - 1 Q4 avec A = la ligne choisie ou Q8 : l'un ou l'autre au hasard, à chances égales (choix fait en T4.1, à valider par Paul).
- **Remplacements** : une Q7 impossible devient une Q5 ; en Saisie, Q6 n'existe pas et devient aussi une Q5 (la plus grosse part du jeu), et Q8 n'existe pas, donc la dernière part est toujours une Q4. S'il n'y a plus rien, un autre type du jeu.
- **Q5 en double** : « après Crimée » vers l'un ou l'autre terminus d'une fourche est la même question, posée une seule fois.
- **Feuille de lancement** : « Ma ligne » (la dernière ligne jouée) seule en haut, déjà choisie, puis « Autres lignes » dans l'ordre du réseau. Sans « Ma ligne », aucune ligne n'est choisie et le bouton dit « Choisis une ligne ». La ligne devient « Ma ligne » au toucher de « Jouer ». Le record affiché est celui de la ligne choisie.
- **Fin** : en plus de l'écran de fin habituel, « Tu maîtrises {k} des {n} stations de la {L} » et un bouton « Jouer La ligne {L} » (sous « Partager »), qui lance La ligne sur la même ligne et en fait sa « Ma ligne ». Le nom du jeu porte le numéro de la ligne (« Focus ligne 7 », « Focus ligne RER A », « Focus ligne T3a » : le RER est nommé, car « A » seul ne le dit pas ; de même « La ligne RER A »), sur l'écran de fin et dans le texte partagé.

### 4. Quiz express (phase 4)

- **Contenu** : un mélange de Q1 à Q7 (Q8 reste réservée à Focus ligne). Toutes les lignes du périmètre. Parts : 15 % Q1, 10 % Q2, 20 % Q3, 15 % Q4, 20 % Q5, 10 % Q6, 10 % Q7, mélangées ; une réserve de 60 questions sans doublon est tirée au départ.
- **Chrono** : 60 secondes, avec une barre de temps en haut à la place des 10 segments, et les secondes restantes à côté des points.
  - Le temps se calcule sur l'heure réelle depuis le début de la partie : il continue de s'écouler si l'appli passe en arrière-plan, et il est recalculé au retour.
  - Quand il est écoulé, la question en cours (pas encore répondue) est retirée, et la partie se termine avec les questions répondues.
- **Rythme** : après une réponse, les états des options s'affichent pendant 700 ms, puis la question suivante arrive automatiquement. Pas de panneau d'explication pendant la partie (le résultat, « Juste ! » ou « Raté », est seulement annoncé aux lecteurs d'écran).
- **Score** : nombre de bonnes réponses, sans demi-point ni pénalité (« presque » ne rapporte rien). Le record est le plus grand nombre de bonnes réponses.
- **Fin** : le score en grand (« 12 bonnes réponses »), puis « Tes réponses » : le récapitulatif de toutes les questions, chacune avec son résultat écrit (Juste, Presque, Raté) et son explication. Une partie sans aucune réponse n'est pas enregistrée.
- **Texte partagé** : la deuxième ligne devient « 12 bonnes réponses en 60 s · série de 5 jours », suivie d'un carré par question répondue.

### 5. La ligne (phase 4)

- **Départ** : le choix de la ligne se fait dans la feuille de lancement, comme pour Focus ligne (« Ma ligne » en premier, mémorisée au toucher de « Jouer »). Chaque pastille déjà jouée affiche le record du joueur dessous (« 21/38 »), et la feuille affiche le record de la ligne choisie : « Record : 21 / 38 en 06:12 ». Adresse de la partie : `/ligne/M7`.
- **Écran** : écran 4 de la maquette.
  - En haut : ✕, la pastille, le nom de la ligne, le compteur « trouvées / total », le chrono et le lien « Je sèche ». Le chrono se calcule sur l'heure réelle : il continue si l'appli passe en arrière-plan.
  - ✕ (ou le bouton retour) demande « Quitter ? Cette partie ne sera pas comptée. » ; « Je sèche » demande aussi confirmation (« Les stations manquantes seront révélées »), car il finit la partie (choix fait en T4.4, à valider par Paul).
  - Au milieu : le plan de ligne vertical (voir [design.md](design.md#plan-de-ligne)). Chaque station est une case vide (barre grisée) jusqu'à ce qu'elle soit trouvée. Le plan défile pour montrer la dernière station trouvée.
  - En bas : le champ de saisie, toujours visible au-dessus du clavier.
- **Saisie et validation** :
  - Pas d'autocomplétion : elle donnerait les réponses.
  - Une proposition est **validée automatiquement** dès que le texte normalisé correspond exactement au nom ou à un alias d'une station de la ligne pas encore trouvée. Sinon, on valide avec la touche Entrée. Exception : si une autre station de la ligne à trouver commence par ce texte suivi d'un mot, on attend la suite ou la touche Entrée.
  - Avec la touche Entrée, l'entrée est reconnue parmi **toutes les stations du périmètre** (comme en Saisie), puis on regarde si elle est sur la ligne : « Mairie d'Issy » tapé sur la 7 est donc « pas sur cette ligne », et non une faute pour Mairie d'Ivry.
  - **Normalisation** :
    - minuscules ;
    - accents retirés ;
    - tirets, apostrophes (' et ’), points et espaces multiples unifiés en un seul espace ;
    - « st » → « saint », « ste » → « sainte » ;
    - suppression des espaces invisibles.
  - **Alias** :
    - chaque partie d'un nom composé (séparateur « – ») est un alias si elle fait au moins 6 caractères et n'apparaît dans le nom d'**aucune autre** station du réseau. Exemple : « Louis Aragon » pour Villejuif – Louis Aragon, mais pas « Villejuif », partagé par quatre stations, ni « Auteuil » (Porte d'Auteuil, Église d'Auteuil) ;
    - plus des alias manuels (`data/overrides/alias.json`), par exemple « Montparnasse » pour Montparnasse – Bienvenüe.
  - **Fautes de frappe** : distance d'édition de Damerau-Levenshtein ≤ 1 pour les entrées de 5 à 9 caractères, ≤ 2 à partir de 10. Seulement si **une seule** station du périmètre est à la distance la plus petite (règle d'architecture.md, choix de T2.1 à valider par Paul) : on cherche parmi toutes les stations, pas seulement celles de la ligne.
  - **Retours** :
    - **Trouvée** : la case se remplit, une surbrillance aux couleurs de la ligne dure 1,5 s, et si l'entrée a été corrigée on affiche « tapé « tolbiak » ✓ ». Le champ se vide.
    - **Déjà trouvée** : le champ tremble, « Déjà trouvée », et le plan défile jusqu'à la station.
    - **Pas sur cette ligne** (station existante ailleurs) : « Gare du Nord n'est pas sur la 7 (lignes 4 et 5) ». On ne perd rien : c'est pédagogique. Le champ se vide.
    - **Inconnue** : « Station inconnue ». **Plusieurs stations** (mot partagé, comme « villejuif ») : « Plusieurs stations : … Précise ta réponse. », comme en Saisie. Un mot qui n'est pas un alias et ne figure que dans un seul nom (« aragon ») : « Nom incomplet : tape le nom en entier (Villejuif – Louis Aragon). ». Le texte reste dans le champ pour être corrigé.
- **Fin** : quand toutes les stations sont trouvées, ou avec « Je sèche ». Dans ce cas, les stations manquantes apparaissent en gris clair et chacune compte comme une erreur pour la maîtrise.
- **Maîtrise** : une station trouvée compte comme une bonne réponse **tapée**, donc +2 comme en Saisie (choix fait en T4.4, à valider par Paul) ; une station révélée, −1.
- **Score** : trouvées / total, plus le temps. Le record par ligne est le plus grand nombre de stations trouvées, puis le temps le plus court. Comme pour les autres jeux, la première partie n'est un record que si au moins une station est trouvée.
- **Écran de fin** : « La ligne 7 », « 21 / 38 » en grand avec « en 06:12 » dessous, le badge « Nouveau record », la série, « Tu maîtrises {k} des {n} stations de la {L} », puis « À revoir : 17 stations » (ou « Aucun oubli ») avec le plan entier, stations révélées en gris. Boutons **Rejouer**, **Partager**, **Accueil**.
- **Texte partagé** : pas de carrés, puisqu'il n'y a pas de questions :

```
Prochain arrêt · La ligne 7
21/38 en 06:12 · série de 5 jours
https://<adresse du jeu>
```

- **Cas particuliers** :
  - **Embranchements (7, 13)** : le plan se divise en deux colonnes (voir la maquette).
  - **Boucles (7bis, 10)** : les stations à sens unique sont dessinées sur une petite boucle. Elles comptent comme les autres.

---

### 6. Défi du jour (T4.5)

Ajouté à la demande de Paul (carte blanche sur le contenu) : comme les jeux de mots quotidiens, **tout le monde a le même défi le même jour**, et on compare son résultat en le partageant.

- **Contenu** : 5 questions, toujours dans cet ordre, de la plus simple à la plus dure :
  1. Q2 · une station terminus, de quelle ligne ?
  2. Q3 · quelles lignes s'arrêtent à cette station ?
  3. Q4 · quelle station relie ces deux lignes ?
  4. Q5 · quelle est la station suivante ?
  5. Q6 · quel est l'intrus ?

  Si un type ne donne rien de sûr, on prend un autre type de la liste, comme dans les autres jeux.
- **Les mêmes pour tous** :
  - les questions sont tirées avec une graine qui vient de la date (le jour à Paris), toujours en mode **Choix** et sur le **Métro** seul, quel que soit le réglage du joueur ;
  - la maîtrise du joueur ne change pas le tirage (tous les sujets ont le même poids) ;
  - le défi change à minuit, heure de Paris. Une partie commencée avant minuit reste celle du jour où elle a commencé (la série, elle, compte le jour où la partie finit) ;
  - **limite connue** : le tirage dépend aussi de la version des données et de l'appli. Un ami qui n'a pas encore touché « Recharger » après une mise à jour peut avoir un autre défi le même jour.
- **Une seule partie par jour** :
  - chaque réponse est gardée dès qu'elle est donnée. Quitter en cours de route (✕, retour, appli fermée) ne permet pas de recommencer : en revenant, on reprend à la première question sans réponse, et les réponses déjà données ne changent plus ;
  - une fois le défi fini, la plaque de l'accueil montre le score, et « Revoir » montre à nouveau l'écran de fin du jour (sans « Rejouer ») ;
  - les réponses gardées ne sont rejouées que sur le même défi (mêmes questions) : si les données ont changé dans la journée, un message le dit à la place, que le défi soit fini ou en cours (on ne recommence pas un défi commencé).
- **Score** : comme les autres quiz, sur 5 avec les demi-points. Pas de record.
- **Maîtrise et série** : le défi compte pour la maîtrise et pour la série, comme une partie normale.
- **Écran de fin** : « Défi du 14 décembre », le score, la série, « À revoir », puis **Partager** et **Accueil**, et la phrase « Nouveau défi demain. ».
- **Texte partagé** :

```
Prochain arrêt · Défi du 14 décembre
4,5/5 · série de 3 jours
🟩🟩🟨🟩🟥
https://<adresse du jeu>
```

- **Sur l'accueil** (variante A choisie par Paul le 2026-12-14) : une grande **plaque du défi**, juste sous l'en-tête, avant la carte de progression. Le défi n'est plus dans la liste des jeux. Trois états :
  - **à jouer** : « Défi du 14 décembre », « 5 questions, les mêmes pour tout le monde », bouton « Jouer le défi » (la partie démarre tout de suite, sans feuille de lancement) ;
  - **en cours** (quitté avant la fin) : « Défi du 14 décembre · en cours », « 2 réponses sur 5 », bouton « Reprendre le défi » ;
  - **fait** : « Défi du 14 décembre · fait », le score en grand (« 4,5 / 5 ») et ses 5 carrés, les boutons « Partager » (même texte qu'à la fin de la partie) et « Revoir » (l'écran de fin du jour), puis « Nouveau défi dans 9 h 12 » (temps qui reste jusqu'à minuit à Paris, mis à jour chaque minute).

## Écrans et navigation

```
Accueil ──► Feuille de lancement (réglages du jeu, ligne si besoin) ──► Partie ──► Fin
   │                                                                      │
   │                                      « Rejouer » relance directement ┘
   └──► Réglages et À propos
```

| Écran | Contenu | Référence |
|---|---|---|
| Accueil | Nom et série (en haut à droite), plaque du Défi du jour (sous l'en-tête), carte de progression, sélecteur de réseau, liste des jeux avec leur niveau. Les jeux pas encore construits sont absents (pas de « bientôt »). | Maquette 1 |
| Feuille de lancement | Voir [Lancement d'un jeu](#lancement-dun-jeu). | À dessiner en phase 3 |
| Partie de quiz | Barre de progression (10 segments), ✕, points, question, réponses, panneau d'explication. | Maquettes 2, 2 bis et 3 |
| La ligne | Voir ci-dessus. | Maquette 4 |
| Fin de partie | Voir [Fin de partie](#fin-de-partie). | À dessiner en phase 3 |
| Réglages et À propos | Réseau, thème (Jour par défaut, Nuit, Automatique), vibrations, classement entre amis (pseudo et groupe, phase 6), réinitialiser la progression (avec confirmation), crédits et licences, version de l'appli et des données. | À dessiner en phase 3 |

L'adresse de chaque écran est stable (par exemple `/jeu/terminus`, `/ligne/M7`, `/reglages`, `/a-propos`), pour que le bouton retour du téléphone marche comme on l'attend.

## Cas limites à couvrir dans les tests

- Une ligne à 4 stations (3bis) : les générateurs ne doivent pas planter faute de leurres.
- La 7bis et la 10 : sens unique, boucle.
- Les stations au nom proche : Saint-Michel et Saint-Michel Notre-Dame, Gare de l'Est et Gare de Lyon, et les stations Villejuif.
- La même station sur 5 lignes (Châtelet, République).
- Un périmètre qui change en pleine partie : impossible, le réglage est verrouillé pendant une partie.
- Une progression enregistrée avec une ancienne version des données : une station qui a disparu est ignorée sans erreur.
