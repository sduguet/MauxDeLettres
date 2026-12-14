# Maux de lettres

Entraînement quotidien au Scrabble francophone (ODS 9), pensé pour une joueuse de club, sur ordinateur.
Application web statique (React + Vite), sans compte ni serveur : tout est calculé dans le navigateur et la
progression reste dans le navigateur (export / import d'une sauvegarde depuis les Réglages).

## Ce que contient l'application

- **Puzzle du jour** (niveaux Initié, Club, Série ; thème du jour ; un essai noté par jour, historique, rattrapage de la semaine).
- **Ma séance** : 5 à 10 minutes prescrites d'après le profil de faiblesses des 14 derniers jours.
- **Mon carnet** : répétition espacée invisible (J+1, J+3, J+7, J+21, J+60), révisions déguisées en mini-jeux.
- **Exercices** : Duplicate express, grand puzzle du dimanche, Classique (stratégie), cases chaudes, analyse d'après-partie,
  tirages fréquents (7, 8, 6+1, 7+1), raccords et benjamins, validité éclair (pièges plausibles), parcours de vocabulaire
  par paliers, semaine ODS.
- **Corrigé pédagogique** partout : top et meilleurs coups survolables sur le plateau, raisons du top, définition
  (Wiktionnaire), rallonges, anagrammes, ajout au carnet.
- **Flamme bienveillante** (jours de repos gagnés), **progression** (courbes, jalons, calibration « sûre / pas sûre »),
  **niveau adaptatif**, **Atelier** de contenu sur mesure (puzzles, tirages, listes) avec import / export.

## Développement

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # tests du moteur (générateur de coups comparé à une recherche exhaustive, puzzles…)
npm run build      # vérification TypeScript + build de production dans dist/
```

Le dictionnaire compressé est déjà dans `public/dict/`. Pour le régénérer depuis `data/` : `npm run build:dict`.

## Déploiement sur Vercel

Importer le dépôt dans Vercel : le préréglage « Vite » est détecté (`vercel.json` fixe la commande `npm run build`,
le dossier `dist` et la réécriture des routes vers `index.html`). Aucune variable d'environnement n'est nécessaire.

## Dictionnaire : source et limites

Voir `data/README.md`. En résumé : liste ODS 9 (416 349 mots) reprise d'un dépôt public, recoupée avec deux autres
listes ; les entrants et sortants sont calculés par différence avec l'ODS 8. L'ODS est une œuvre de Larousse et de la
FISF : cette liste n'est pas officielle et l'application est destinée à un usage privé. Les définitions viennent du
Wiktionnaire (connexion Internet nécessaire) et peuvent manquer pour les formes rares.
