# Prochain arrêt

Jeu web mobile (PWA) pour apprendre le réseau de transport parisien : stations, lignes, terminus, correspondances. Projet perso, en français, sans monétisation.

## Où trouver quoi

| Fichier | Contenu |
|---|---|
| `docs/vision.md` | Pourquoi, pour qui, principes, décisions prises |
| `docs/jeux.md` | Règles de chaque jeu, types de questions, score, maîtrise, écrans |
| `docs/donnees.md` | Sources IDFM, pièges, modèle `network.json`, script, vérifications |
| `docs/design.md` | Thèmes Jour et Nuit, jetons, typographie, composants, rédaction |
| `docs/maquette.html` | Maquette de référence des écrans (ouvrir dans un navigateur) |
| `docs/architecture.md` | Technique, arborescence, contrats du moteur, état persistant, déploiement |
| `docs/roadmap.md` | Tâches à faire, dans l'ordre, et journal |

**Les docs sont la source de vérité.** Si le code doit s'en écarter, on met d'abord à jour le doc concerné et on le note dans le journal de la roadmap. On ne s'en écarte jamais en silence.

## Façon de travailler

- **Une session = une tâche** de `docs/roadmap.md`. Lire la tâche et les sections qu'elle cite, pas plus.
- **À la fin de la tâche** :
  - lancer `npm test`, `npm run lint` et `npm run build` (et `npm run data:check` si les données ont changé) ;
  - cocher la tâche, ajouter une ligne au journal ;
  - faire un commit qui commence par le numéro de la tâche (`T2.2 : générateurs Q1 à Q4`).
- **En cas de doute sur une règle de jeu ou de design**, poser la question à Paul plutôt que d'inventer.

## Règles

- **Langue** :
  - l'interface, les docs et les messages de commit sont en français ;
  - les identifiants de code sont en anglais, sauf les termes du domaine déjà fixés dans les docs (`terminus`, `saisie`, `choix`, `etendu`…).
- **Données** :
  - aucun fait sur le réseau n'est écrit en dur dans le code (noms, couleurs, terminus, correspondances) : tout vient de `public/data/network.json` ;
  - on ne modifie jamais ce fichier à la main : on modifie `data/overrides/` ou le script, puis on relance `npm run data:build`.
- **Logique** :
  - `src/domain/` est du TypeScript pur, sans React ni API du navigateur, et chaque règle y est testée ;
  - un générateur de questions renvoie `null` plutôt qu'une question ambiguë.
- **Interface** :
  - mobile d'abord : on développe dans une fenêtre de 360 × 740 px ;
  - couleurs uniquement par les jetons de `src/styles/tokens.css`, sauf les couleurs des lignes, qui viennent des données ;
  - zones tactiles d'au moins 44 px, texte d'au moins 13 px ;
  - le numéro de ligne est toujours écrit, la couleur ne suffit jamais ;
  - le mode Jour est le mode par défaut, et chaque écran doit aussi être juste en mode Nuit.
- **Rédaction** : on tutoie, on respecte la typographie française et le format des noms de station (voir `docs/design.md`, Rédaction).
- **Juridique** : ni logo RATP ou IDFM, ni « RATP » dans le nom, ni police Parisine, ni plan officiel du métro.
- **Dépendances** : pas de nouvelle dépendance sans justification dans le journal.

## Commandes

Node.js est installé avec **nvm** (version dans `.nvmrc`). Si `node` ou `npm` est introuvable dans un shell (cas des shells non interactifs, qui ne lisent pas `~/.zprofile`), préfixer la commande :

```
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use >/dev/null; <commande>
```

Les scripts seront créés en T0.1 :

```
npm run dev          # serveur de développement
npm test             # tests unitaires (Vitest)
npm run test:e2e     # tests de bout en bout (Playwright, site construit, Chrome du Mac)
npm run lint
npm run build        # build de production dans dist/, puis vérification des budgets de poids
npm run data:build   # régénère public/data/network.json (ajouter -- --refresh pour retélécharger)
npm run data:check   # vérifie network.json
```
