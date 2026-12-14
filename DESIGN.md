---
name: Le Quotidien
---

# DESIGN.md — « Le Quotidien »

Maquette visuelle de Maux de lettres depuis décembre 2026. Elle remplace la palette « papier crème, brique et canard » décrite au § 2 de `docs/design.md` (le reste de ce document, parcours, écrans et micro-copies, reste la référence fonctionnelle).

## Thèse
L'application se lit comme la une d'un quotidien moderne : le puzzle du jour est l'article principal, la séance et le carnet sont les colonnes voisines, les exercices sont rangés par rubriques. Refus du tableau de bord en cartes arrondies sur fond crème.

## Matières
- **Papier blanc** `#FFFFFF`, gris journal `#F2F1EC` pour les encadrés. Pas de crème.
- **Encre** `#111111`. Filets fins `#D6D4CC`, filets épais en encre (3 px) en tête des encadrés et de la une ; double filet sous le bandeau.
- **Action** : bleu cobalt `#1638C9` (boutons principaux, lien actif). Une seule action pleine par zone ; les actions secondaires sont des boutons blancs à bord d'encre qui s'inversent au survol.
- **Rubriques** (couleur portée par `data-section` → `--sec`) : Partie = cobalt `#1638C9`, Repérage = orange brûlé `#C2410C`, Mots = vert `#0B7A4E`, Suivi = violet `#6B2FB3`.
- **Surligneur** `#FFD84D` : thème du jour, étiquette « Thème du jour », sélection de texte, coordonnée active du plateau.
- **Vermillon** `#E23B1F` : la flamme, le « x » du logo, le compteur du carnet.
- Angles nets (2 à 4 px), pas d'ombre portée hors fenêtres flottantes et pions.

## Typographie
- Titres, chapôs et logo : **Source Serif 4** (variable, coupe optique automatique), 700 à 800, approche serrée.
- Interface, texte courant, boutons, pions : **Libre Franklin** (variable), la grotesque des journaux.
- Base 16 px (réglable 18 / 20 px). Titre de une `3.25rem`, titre d'écran `2.25rem`.

## Composants
- **Bandeau** : logo serif à gauche, trois rubriques principales avec icône au trait et soulignement épais cobalt pour la page active, flamme, menu « Plus », plein écran.
- **Encadré** (`.mdl-card`) : filet d'encre de 3 px en tête, filet fin autour, sans arrondi.
- **Une** (`.mdl-une`) : grille 2 / 1 / 1 séparée par des filets verticaux ; titre de colonne coloré précédé d'un carré de rubrique ; chiffres clés en grand serif de la couleur de la rubrique.
- **Rubrique** (`.mdl-rubrique`) : colonne de titre à gauche (filet de 6 px de la couleur de rubrique), articles en trois colonnes séparées par des filets ; tout l'article est cliquable, teinte de rubrique au survol, « Ouvrir → » en couleur.
- **Retours** : encadré à filet complet teinté de l'état, pictogramme rond ; jamais de barre sur un seul côté.
- **Icônes** : SVG au trait 1,75 px (`src/components/Icons.tsx`), pas de caractères Unicode en guise d'icônes.

## Mouvement
120 à 320 ms, sortie exponentielle ; tout tombe à 0 en mouvement réduit.
