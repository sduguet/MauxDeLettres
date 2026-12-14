# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Une joueuse de Scrabble de club (Duplicate et Classique, ODS 9), qui s'entraîne chaque jour sur ordinateur, souris et clavier. Usage privé, une seule utilisatrice. Elle n'a pas besoin d'une interface « senior » : texte de taille normale, interface d'adulte.

## Product Purpose
Un entraînement quotidien court et mesuré comme en club : puzzle du jour, séance prescrite d'après les faiblesses, carnet de mots à revoir (répétition espacée), exercices ciblés, progression.

## Operating Context
Application web statique (React + Vite) déployée sur Vercel, sans compte ni serveur ; tout est calculé et enregistré dans le navigateur. Bureau uniquement (≥ 1200 px).

## Capabilities and Constraints
- Dictionnaire ODS 9 compressé dans `public/dict/`, définitions via le Wiktionnaire (connexion requise).
- Réglages d'accessibilité conservés : trois tailles de texte (16 / 18 / 20 px), contraste élevé, animations réduites.
- Toutes les fonctions existantes doivent rester intactes lors d'un changement de maquette.

## Brand Commitments
- Nom : « Maux de lettres » (le « x » mis en couleur dans le logo).
- Direction fixée par Simon (décembre 2026), d'après deux images de référence : pour l'application, un univers bleu nuit et blanc avec un accent pêche, contours épais, boutons pilule, pastilles rondes, gouttes et taches d'encre, petites mascottes en tache d'encre ; pour le plateau, un feutre vert quadrillé dans un cadre en bois, des pions en bois clair et des cases primées colorées (rouge, jaune, bleu). Boutons et parcours évidents, simples d'accès. Une première maquette « journal » a été refusée.
- Ton : vouvoiement, phrases courtes, chaleureux et adulte.

## Product Principles
1. Chercher avant de montrer : aucune aide avant la validation, les indices sont demandés et comptés.
2. Mesurer comme en club : en pourcentage du top.
3. Une chose à la fois : une consigne, une zone de jeu, une action principale.
4. Ne jamais coder une information par la seule couleur.

## Accessibility & Inclusion
Contraste AA au minimum (AAA visé pour le texte courant), cibles ≥ 44 px, focus visible, mode contraste élevé et mouvement réduit.
