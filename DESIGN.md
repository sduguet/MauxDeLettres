---
name: Encre
---

# DESIGN.md — « Encre »

Maquette visuelle de Maux de lettres depuis décembre 2026, d'après deux images de référence choisies par Simon (une application « taches d'encre » bleu nuit et pêche ; un plateau de Scrabble vert dans un cadre en bois). Elle remplace la palette du § 2 de `docs/design.md` ; le reste de ce document (parcours, écrans, micro-copies) reste la référence fonctionnelle.

## Thèse
Une application ronde et joyeuse, à l'encre : de grandes zones bleu nuit qui coulent sur une page blanche, des contours épais, des boutons pilule et une petite mascotte en tache d'encre. Le plateau, lui, est un objet de jeu : feutre vert, cadre en bois, pions en bois clair.

## Couleurs
- **Bleu nuit** `#1C1A33` : en-tête, bandeau d'accueil, contours (2 px, 3 px en contraste élevé), sélections, textes.
- **Blanc** `#FFFFFF` pour la page et les cartes ; `#F3F1F8` pour les zones secondaires.
- **Pêche** `#F9B07A` (survol `#F59A57`) : l'action principale (texte bleu nuit dessus), la rubrique active du menu, le thème du jour. Pêche pâle `#FDE6D3` pour les fonds doux (étapes de séance, exercice du thème, bandeaux).
- **Orange** `#F07A3A` : la flamme et le « x » du logo sur fond clair.
- États : succès `#1E7F55`, erreur `#C8372D`, avertissement `#8A5300`, toujours avec un pictogramme.

## Plateau
Cadre bois (dégradé `#9B5428` → `#7A3E1D` → `#5E2E14`, coordonnées crème), feutre `#1D6650` aux lignes `#0E3F32`. Cases primées : mot triple rouge `#E5463B`, mot double jaune `#F4BE2E`, lettre triple bleu `#2A6FD6`, lettre double bleu clair `#7FC2F0`. Pions en bois clair `#F1D3A2` → `#E2B97E`, tranche `#A8773F`, lettres en Nunito 800.

## Typographie
- Titres et logo : **Fredoka** (ronde), 600.
- Interface, texte, pions : **Nunito**, 500 pour le texte, 800 pour les boutons et libellés forts.
- Base 16 px (réglable 18 / 20 px).

## Formes et composants
- Boutons pilule à contour bleu nuit. Principal : pêche avec un petit socle d'encre de 3 px qui s'écrase au clic. Secondaire : blanc, s'inverse en bleu nuit au survol. Sur fond nuit, les secondaires passent en contour blanc.
- Cartes : arrondi 24 à 28 px, contour 2 px, pas d'ombre floue. La carte du puzzle du jour est pleine, en bleu nuit.
- Pastilles rondes (`.mdl-disc`) pour les chiffres clés, pilules (`.mdl-pill`) pour les étiquettes, puces rondes (`.mdl-chip`) pour les liens de navigation.
- Contrôles segmentés en pilules : l'option choisie passe en bleu nuit avec un point pêche.
- Coulure d'encre (`--drip`, masque SVG répété) sous l'en-tête et sous le bandeau d'accueil.
- Mascotte `InkBlob` (`src/components/Blob.tsx`) : accueil, premier lancement, états vides.
- Icônes : SVG au trait 1,75 px (`src/components/Icons.tsx`).

## Mouvement
140 à 360 ms, sortie douce ; les cartes d'exercice se soulèvent de 3 px au survol. Tout tombe à 0 en mouvement réduit.
