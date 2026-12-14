# Maux de lettres — Spécification UI/UX

Web app desktop d'entraînement au Scrabble francophone (Duplicate et Classique, ODS).
Une seule utilisatrice : joueuse de club initiée, 60 ans et plus, souris et clavier, écran de 13 à 24 pouces.
Stack cible : Vite, React 19, TypeScript, CSS pur avec variables CSS, react-router, zustand. Aucune librairie UI.

Conventions de ce document :
- `.mdl-xxx` : classes CSS suggérées (préfixe `mdl` pour « Maux de lettres »). Composants React en `PascalCase`.
- Les micro-copies entre « » sont **exactes** : à reprendre telles quelles. Centraliser toutes les chaînes dans `src/i18n/fr.ts` (accords au féminin : « sûre », « prête »).
- Les exemples de mots sont illustratifs : la vérité vient du dictionnaire chargé.

> **Maquette visuelle remplacée (décembre 2026).** Les couleurs, polices, rayons et ombres du § 2 sont remplacés par `DESIGN.md` à la racine (« Le Quotidien »). Les principes, parcours, écrans et micro-copies de ce document restent valables.

---

## 1. Principes

1. **Le confort d'abord.** Gros caractères, contrastes forts, cibles de 44 px au moins, rien qui clignote, rien qui presse. Le chronomètre est désactivé par défaut et ne devient jamais rouge.
2. **Chercher avant de montrer.** Rien n'aide à trouver avant la validation : ni validité des mots formés, ni surlignage des bonnes cases. Les indices sont gradués, toujours demandés et toujours comptés.
3. **Mesurer comme en club.** On note en % du top. Le manque à gagner est expliqué et classé, sans jugement.
4. **Une chose à la fois.** Chaque écran a une consigne d'une phrase, une zone de jeu et une rangée d'actions. Une seule action primaire par écran.
5. **Les erreurs reviennent, l'utilisatrice ne gère rien.** Les ratés vont au carnet. La répétition espacée tourne en coulisse : on montre seulement « 12 mots à revoir aujourd'hui ».
6. **Un ton chaleureux et adulte.** Vouvoiement, phrases courtes, ni infantilisation, ni gamification gadget. Seule exception : une flamme sobre pour la régularité.
7. **Ne jamais coder une information par la couleur seule.** Il y a toujours une icône, un libellé ou une forme en plus.

---

## 2. Design tokens

### 2.1 Polices

| Usage | Police | Paquet npm | Graisses |
|---|---|---|---|
| Interface (texte, boutons, titres) | **Atkinson Hyperlegible Next** | `@fontsource/atkinson-hyperlegible-next` (si indisponible : `@fontsource/atkinson-hyperlegible`) | 400, 700 (+ 400 italique) |
| Pions, chevalet, mots affichés en grand, notation | **Lexend** | `@fontsource/lexend` | 500, 700 |
| Logo uniquement | **Fraunces** | `@fontsource/fraunces` | 600 |

Pourquoi ces choix :
- **Atkinson Hyperlegible** a été conçue par le Braille Institute pour les personnes malvoyantes. Les glyphes ambigus y sont différenciés (I l 1, O 0, rn/m), les contre-formes sont ouvertes et la hauteur d'x est grande. C'est idéal pour une lectrice senior. La version « Next » couvre bien les accents français et offre plus de graisses.
- **Lexend** est une police géométrique large, à l'espacement généreux, conçue pour la fluidité de lecture. Ses capitales sont très distinctes (I/J, O/Q, C/G, U/V) : c'est exactement ce qu'il faut sur un pion vu en petit format sur le plateau. Ses chiffres sont nets pour les valeurs en indice. Utiliser `font-variant-numeric: tabular-nums` pour les scores.
- **Fraunces** est une serif chaleureuse, réservée au mot-symbole « Maux de lettres ». Elle donne l'élégance sans nuire à la lisibilité du reste.

Import dans `main.tsx` :
```ts
import '@fontsource/atkinson-hyperlegible-next/400.css';
import '@fontsource/atkinson-hyperlegible-next/700.css';
import '@fontsource/atkinson-hyperlegible-next/400-italic.css';
import '@fontsource/lexend/500.css';
import '@fontsource/lexend/700.css';
import '@fontsource/fraunces/600.css';
```

### 2.2 Palette : « papier, encre, brique et canard »

Une palette chaleureuse et calme : papier crème, encre brun-noir, bleu ardoise pour l'action, terracotta pour l'identité et la flamme. Le plateau reprend la **structure** classique (positions des cases bonus) avec une palette propre : brique et canard, pas le vert ni le rouge vif de Mattel.

Contrastes vérifiés sur `--c-paper` (#FBF7F0) :
- `--c-ink` 16:1 (AAA) ; `--c-ink-2` 9:1 (AAA) ; `--c-ink-3` 5,6:1 (AA, réservé aux libellés de 16 px et plus) ;
- `--c-primary` 8,7:1 ; blanc sur `--c-primary` 8,9:1 ; blanc sur `--c-accent` 5,8:1 ; blanc sur `--cell-mt` 7,2:1 ; blanc sur `--cell-lt` 6,9:1.

Daltonisme : les cases « triple » sont foncées et les « double » claires, ce qui donne une différence de luminance perceptible par tous. Les « mot » sont dans la famille rouge-brique et les « lettre » dans la famille bleu-canard : l'axe bleu/jaune est conservé chez les deutéranopes et protanopes. Chaque case porte aussi un libellé MT, MD, LT ou LD.

### 2.3 Bloc `:root` complet

```css
/* ===== tokens.css ===== */
:root {
  /* ---------- Typographie ---------- */
  --font-ui: "Atkinson Hyperlegible Next", "Atkinson Hyperlegible", "Segoe UI", system-ui, sans-serif;
  --font-tile: "Lexend", "Atkinson Hyperlegible Next", system-ui, sans-serif;
  --font-logo: "Fraunces", Georgia, serif;

  /* La taille de base est portée par html (cf. data-text-size). 1rem = 18 / 21 / 24 px */
  --fs-xs: 0.8125rem;   /* 14,6 / 17 / 19,5 px — mentions légales, unités de graphique */
  --fs-sm: 0.875rem;    /* 15,75 / 18,4 / 21 px — libellés secondaires */
  --fs-md: 1rem;        /* texte courant */
  --fs-lg: 1.25rem;     /* consignes, sous-titres */
  --fs-xl: 1.5rem;      /* titres de carte, titres de modale */
  --fs-2xl: 2rem;       /* titre d'écran */
  --fs-3xl: 2.75rem;    /* gros chiffre de résultat (87 %) */
  --fs-display: 3.5rem; /* mot à juger (Validité éclair, Raccords) */

  --lh-tight: 1.2;
  --lh-body: 1.5;
  --fw-regular: 400;
  --fw-bold: 700;
  --tracking-word: 0.06em; /* mots affichés en capitales */

  /* ---------- Couleurs : base ---------- */
  --c-paper: #FBF7F0;        /* fond d'application */
  --c-paper-2: #F4EEE3;      /* bandeaux, zones secondaires */
  --c-surface: #FFFFFF;      /* cartes, modales, champs */
  --c-ink: #1F1B16;          /* texte principal */
  --c-ink-2: #4A433A;        /* texte secondaire */
  --c-ink-3: #6B6257;        /* libellés discrets (≥ 16 px) */
  --c-line: #DDD3C3;         /* bordures légères */
  --c-line-strong: #A89A86;  /* bordures de champs (≥ 3:1) */

  --c-primary: #2F4A6B;      /* bleu ardoise : actions */
  --c-primary-hover: #243A55;
  --c-primary-active: #1B2D43;
  --c-primary-soft: #E3EAF2; /* fond sélection, survol léger */
  --c-on-primary: #FFFFFF;

  --c-accent: #A94A24;       /* terracotta : identité, flamme */
  --c-accent-soft: #F6E2D6;

  --c-success: #2F6B3A;
  --c-success-soft: #E2EFE3;
  --c-error: #A3332A;
  --c-error-soft: #F7E1DD;
  --c-warning: #7F5300;
  --c-warning-soft: #F8EDD2;

  --c-focus: #1A5FB4;        /* anneau de focus */
  --c-overlay: rgba(31, 27, 22, 0.45);

  /* ---------- Plateau ---------- */
  --board-frame: #D9CBB0;    /* cadre + gouttière des coordonnées */
  --board-gap: #BFAE8F;      /* lignes entre cases */
  --cell-bg: #F1EADB;        /* case simple */
  --cell-ink: #7A6E5E;       /* libellés des cases (MT, LD…) si fond clair */
  --cell-mt: #A63D2F;        /* mot compte triple */
  --cell-mt-ink: #FFFFFF;
  --cell-md: #EBC3B2;        /* mot compte double (et étoile) */
  --cell-md-ink: #5C2318;
  --cell-lt: #1F5F7A;        /* lettre compte triple */
  --cell-lt-ink: #FFFFFF;
  --cell-ld: #BCD8E4;        /* lettre compte double */
  --cell-ld-ink: #173F52;
  --coord-ink: #4A433A;

  /* ---------- Pions ---------- */
  --tile-bg: #F3DDB0;        /* pion posé (bois clair) */
  --tile-bg-2: #E9CC93;      /* dégradé bas */
  --tile-edge: #B8955A;
  --tile-ink: #2A2118;
  --tile-value-ink: #5A4A33;
  --tile-new-bg: #FFF4D6;    /* pion provisoire (posé ce tour) */
  --tile-new-border: var(--c-primary);
  --tile-joker-ink: #1F5F7A; /* lettre d'un joker */
  --tile-last-ring: var(--c-accent);       /* dernière pose */
  --tile-ghost-bg: #DCE6F2;  /* coup survolé dans le corrigé */
  --tile-ghost-ink: #1B2D43;
  --tile-ghost-border: var(--c-primary);
  --tile-hot-ring: #7F5300;  /* chasse aux cases chaudes : marqueur posé */

  /* ---------- Espacements (px fixes : la mise en page ne doit pas exploser en très grand texte) ---------- */
  --sp-1: 4px;
  --sp-2: 8px;
  --sp-3: 12px;
  --sp-4: 16px;
  --sp-5: 24px;
  --sp-6: 32px;
  --sp-7: 48px;
  --sp-8: 64px;

  /* ---------- Rayons ---------- */
  --r-sm: 6px;   /* pions, badges carrés */
  --r-md: 10px;  /* boutons, champs */
  --r-lg: 16px;  /* cartes, modales */
  --r-pill: 999px;

  /* ---------- Ombres (douces, chaudes) ---------- */
  --sh-1: 0 1px 2px rgba(60, 40, 20, 0.10);
  --sh-2: 0 2px 6px rgba(60, 40, 20, 0.10), 0 1px 2px rgba(60, 40, 20, 0.08);
  --sh-3: 0 8px 24px rgba(60, 40, 20, 0.14), 0 2px 6px rgba(60, 40, 20, 0.08);
  --sh-tile: 0 2px 0 var(--tile-edge), 0 3px 4px rgba(60, 40, 20, 0.18);
  --sh-tile-lift: 0 6px 0 var(--tile-edge), 0 10px 16px rgba(60, 40, 20, 0.22);

  /* ---------- Focus ---------- */
  --focus-ring: 0 0 0 2px var(--c-paper), 0 0 0 5px var(--c-focus);

  /* ---------- Mouvement ---------- */
  --dur-fast: 120ms;
  --dur: 200ms;
  --dur-slow: 320ms;
  --ease: cubic-bezier(0.2, 0.6, 0.2, 1);

  /* ---------- Gabarit ---------- */
  --header-h: 64px;
  --content-max: 1440px;
  --page-pad-x: clamp(24px, 3vw, 48px);
  --page-pad-y: 16px;
  --panel-w: clamp(380px, 30vw, 480px);   /* panneau latéral des écrans à plateau */
  --target-min: 44px;                     /* cible cliquable minimale */
  --control-h: 52px;                      /* hauteur des boutons standards */
  --control-h-lg: 64px;                   /* boutons primaires d'exercice */

  /* Plateau : la plus grande taille possible en hauteur, bornée par la largeur disponible */
  --board-size: clamp(
    540px,
    min(calc(100dvh - var(--header-h) - 2 * var(--page-pad-y)),
        calc(100vw - var(--panel-w) - 2 * var(--page-pad-x) - var(--sp-6))),
    900px
  );
  /* 15 cases + gouttière de coordonnées (0,6 case) */
  --cell: calc(var(--board-size) / 15.6);
  --rack-tile: clamp(48px, calc((var(--panel-w) - 2 * var(--sp-4) - 6 * var(--sp-2)) / 7), 64px);

  /* ---------- Graphiques ---------- */
  --chart-1: #2F4A6B;  /* série principale */
  --chart-2: #A94A24;  /* comparaison */
  --chart-3: #2F6B3A;
  --chart-grid: #E6DDCF;
  --chart-axis: #6B6257;

  color-scheme: light;
}

/* ===== Tailles de texte : <html data-text-size="normal|grand|tres-grand"> ===== */
html { font-size: 131.25%; }                                /* défaut = grand : 21 px */
html[data-text-size="normal"]     { font-size: 112.5%; }    /* 18 px */
html[data-text-size="grand"]      { font-size: 131.25%; }   /* 21 px */
html[data-text-size="tres-grand"] { font-size: 150%; }      /* 24 px */
/* En très grand, le panneau latéral s'élargit pour ne pas tronquer les consignes */
html[data-text-size="tres-grand"] { --panel-w: clamp(420px, 34vw, 540px); }

/* ===== Contraste élevé : <html data-contrast="high"> ===== */
html[data-contrast="high"] {
  --c-paper: #FFFFFF;
  --c-paper-2: #F2F2F2;
  --c-surface: #FFFFFF;
  --c-ink: #000000;
  --c-ink-2: #1F1B16;
  --c-ink-3: #3A342C;
  --c-line: #6B6257;
  --c-line-strong: #000000;
  --c-primary: #1B2D43;
  --c-primary-hover: #0F1C2C;
  --c-primary-soft: #D3DEEA;
  --c-accent: #8A3515;
  --c-success: #1E4F27;
  --c-error: #8A1F17;
  --c-warning: #5C3B00;
  --c-focus: #0047AB;

  --board-frame: #8C7B5E;
  --board-gap: #3A342C;
  --cell-bg: #FFFFFF;
  --cell-ink: #3A342C;
  --cell-mt: #8E2A1E;
  --cell-md: #F0B49C;  --cell-md-ink: #000000;
  --cell-lt: #0D4A63;
  --cell-ld: #9CC8DC;  --cell-ld-ink: #000000;
  --coord-ink: #000000;

  --tile-bg: #FFE7B3;
  --tile-bg-2: #FFE7B3;   /* pas de dégradé */
  --tile-edge: #000000;
  --tile-ink: #000000;
  --tile-value-ink: #000000;
  --tile-joker-ink: #0D4A63;

  --sh-1: none; --sh-2: none; --sh-3: 0 0 0 2px #000;
  --focus-ring: 0 0 0 3px #FFFFFF, 0 0 0 6px var(--c-focus);
}
html[data-contrast="high"] .mdl-tile { border: 2px solid #000; }
html[data-contrast="high"] .mdl-card,
html[data-contrast="high"] .mdl-btn--secondary { border-width: 2px; }

/* ===== Mouvement réduit (préférence système OU réglage data-motion="reduced") ===== */
@media (prefers-reduced-motion: reduce) {
  :root { --dur-fast: 0ms; --dur: 0ms; --dur-slow: 0ms; }
}
html[data-motion="reduced"] { --dur-fast: 0ms; --dur: 0ms; --dur-slow: 0ms; }

/* ===== Base ===== */
html { background: var(--c-paper); color: var(--c-ink); font-family: var(--font-ui);
       line-height: var(--lh-body); -webkit-font-smoothing: antialiased; }
body { min-width: 1280px; margin: 0; }
:focus-visible { outline: none; box-shadow: var(--focus-ring); border-radius: var(--r-sm); }
```

Notes d'implémentation :
- Les **espacements sont en px** et les **textes en rem** : la taille de texte agrandit le texte sans déformer la grille de mise en page.
- Le **plateau est piloté par la taille du viewport**, pas par la taille de texte. Les libellés de cases et les coordonnées suivent `--cell`, avec un plancher (voir §3.6).
- Toutes les variables d'état (`data-text-size`, `data-contrast`, `data-motion`) sont posées sur `<html>` par un `useEffect` branché sur le store `useSettings`.

---

## 3. Composants

Dimensions données au niveau de texte « grand » (1rem = 21 px) quand elles dépendent du texte.

### 3.1 Button : `Button` / `.mdl-btn`

Anatomie : `[icône 24px optionnelle] Libellé [kbd optionnel]`.

| Variante | Classe | Fond | Texte | Bordure | Usage |
|---|---|---|---|---|---|
| Primaire | `.mdl-btn--primary` | `--c-primary` | `--c-on-primary` | aucune | Une seule par écran : Valider, Commencer, Continuer |
| Secondaire | `.mdl-btn--secondary` | `--c-surface` | `--c-primary` | 2px `--c-primary` | Indice, Révéler, Passer |
| Discret | `.mdl-btn--ghost` | transparent | `--c-primary` | aucune, texte souligné au survol | Annuler, Retour, liens d'action |
| Danger | `.mdl-btn--danger` | `--c-surface` | `--c-error` | 2px `--c-error` | Réinitialiser, Supprimer (toujours suivi d'une confirmation) |

Tailles :
- `md` (défaut) : hauteur `--control-h` (52px), padding horizontal 24px, `--fs-md`, gras, rayon `--r-md`.
- `lg` : hauteur `--control-h-lg` (64px), padding horizontal 32px, `--fs-lg`. Actions principales d'exercice et cartes d'accueil.
- `icon` : 52×52, icône 24px, **toujours avec un `aria-label` et une infobulle native `title`**. N'utiliser que pour Fermer (×) et Pause. Tout le reste porte un texte.

États :
- survol : primaire → `--c-primary-hover` ; secondaire → fond `--c-primary-soft` ; transition `--dur-fast` ;
- actif : `--c-primary-active`, translateY(1px) ;
- focus : `--focus-ring` ;
- désactivé : opacité 0.45, `cursor: not-allowed`, et **toujours un texte expliquant pourquoi** à proximité (ex. « Posez au moins une lettre pour valider ») ;
- chargement : libellé conservé, petit spinner de 20px à gauche, `aria-busy="true"`, largeur figée.

Raccourci affiché : `<kbd class="mdl-kbd">Entrée</kbd>` à droite du libellé, `--fs-xs`, fond `rgba(255,255,255,.18)` sur primaire et `--c-paper-2` sur secondaire, rayon 4px, padding 2px 6px.

### 3.2 Card : `Card` / `.mdl-card`

- Fond `--c-surface`, bordure 1px `--c-line`, rayon `--r-lg`, ombre `--sh-1`, padding 24px (32px pour `.mdl-card--hero`).
- Une carte cliquable (`.mdl-card--link`) est un vrai `<a>` ou `<button>`, sans bouton imbriqué. Survol : `--sh-2` et bordure `--c-line-strong`. Focus : anneau.
- Structure : `.mdl-card__eyebrow` (`--fs-sm`, `--c-ink-2`, majuscules espacées 0.04em) / `.mdl-card__title` (`--fs-xl`, gras) / `.mdl-card__body` / `.mdl-card__footer` (alignée en bas, actions à droite).

### 3.3 Tile (pion) : `Tile` / `.mdl-tile`

Anatomie : carré aux coins arrondis, lettre centrée et valeur en indice en bas à droite.

```
 ┌───────────┐
 │           │
 │     K     │   lettre : Lexend 700, 58 % du côté
 │         10│   valeur : Lexend 500, 26 % du côté (plancher 11px), bas-droite, marge 6 %
 └───────────┘
```

| État | Classe modificatrice | Rendu |
|---|---|---|
| Posé (grille) | `.mdl-tile` | fond dégradé `--tile-bg`→`--tile-bg-2`, ombre `--sh-tile`, encre `--tile-ink` |
| Provisoire (posé ce tour) | `--new` | fond `--tile-new-bg`, bordure 3px `--tile-new-border` (intérieure), légère élévation `--sh-tile-lift` |
| Joker | `--joker` | lettre en **couleur `--tile-joker-ink`**, **pas de valeur** (indice vide), petit cercle de 18 % en haut à gauche (pastille pleine, couleur joker). Dans la notation et les listes, la lettre du joker s'écrit en minuscule (« RAViER ») |
| Joker sur chevalet (non attribué) | `--blank` | pion vide avec un « ? » gris `--c-ink-3` de 40 % |
| Dernière pose (coup précédent) | `--last` | anneau intérieur 3px `--tile-last-ring` |
| Fantôme (coup survolé du corrigé, aperçu de notation) | `--ghost` | fond `--tile-ghost-bg`, encre `--tile-ghost-ink`, bordure 2px pointillée `--tile-ghost-border`, sans ombre |
| Glissé | `--dragging` | opacité 0.5 à l'emplacement d'origine ; l'aperçu suit le curseur avec `--sh-tile-lift` |
| Sélectionné (chevalet, clic) | `--selected` | translateY(-6px) + anneau `--focus-ring` |
| Juste / faux (exercices de mots) | `--ok` / `--ko` | ✓ ou × en indice haut-droite (SVG 16px), bordure `--c-success` / `--c-error` |

Tailles : `size="board"` (= `--cell` moins 2px), `size="rack"` (= `--rack-tile`), `size="word"` (56px, pour afficher un mot dans les exercices hors plateau), `size="sm"` (32px, listes du corrigé).

Valeurs des lettres (ODS, à mettre en constante) : A E I L N O R S T U = 1 ; D G M = 2 ; B C P = 3 ; F H V = 4 ; J Q = 8 ; K W X Y Z = 10 ; joker = 0.

Accessibilité : `aria-label="R, 1 point"`, `"joker utilisé comme I, 0 point"`, `"R, 1 point, posé ce tour"`.

### 3.4 Rack (chevalet) : `Rack` / `.mdl-rack`

```
 ┌───────────────────────────────────────────────────┐
 │ [R1] [A1] [V4] [I1] [E1] [R1] [ ? ]                │  ← 7 pions --rack-tile, gap 8px
 └───────────────────────────────────────────────────┘
   [⟲ Mélanger  1]   [A→Z Ordre alphabétique  2]          ← boutons secondaires md
```

- Socle : fond `#E4D6BC` (`--c-paper-2` en contraste élevé), rayon `--r-md`, padding 12px, ombre interne `inset 0 -4px 0 rgba(0,0,0,.08)`. Hauteur = `--rack-tile` + 24px.
- Une case vide (lettre posée sur la grille) reste visible : emplacement en creux, bordure pointillée `--c-line-strong`. Le chevalet ne « saute » pas.
- **Mélanger** (touche `1`) : permutation aléatoire, animation de 200ms (désactivée si mouvement réduit).
- **Ordre alphabétique** (touche `2`) : tri A→Z, joker à la fin.
- Glisser-déposer : un pion du chevalet se glisse sur une case vide du plateau, ou entre deux pions du chevalet pour le réordonner. API HTML5 drag-and-drop ou pointer events. Cible de dépôt mise en évidence par une bordure 3px `--c-primary`.
- Clic sur un pion du chevalet : il est sélectionné ; un clic sur une case vide le pose ; Échap le désélectionne. C'est une alternative au glisser pour les mains moins sûres.
- Un joker déposé sur le plateau ouvre la **modale « Lettre du joker »** (grille A-Z de boutons 56px, voir §3.12).
- Pour les tirages à 8 lettres (7+1), le chevalet accepte 8 pions ; la lettre en plus est séparée par un espace de 16px et porte un liseré `--c-accent`.

### 3.5 Board & Cell : `Board`, `BoardCell` / `.mdl-board`, `.mdl-cell`

#### Dimensions

- `--board-size` (cf. tokens) inclut une gouttière de coordonnées de 0,6 case en haut et à gauche. Grille interne = 15 × `--cell`, lignes de 2px `--board-gap`, cadre 8px `--board-frame`, rayon `--r-md`.
- Valeurs obtenues (fenêtre de navigateur ordinaire, onglets visibles) :

| Écran | Viewport utile approximatif | Plateau | Case |
|---|---|---|---|
| 1280×720 | 1280×600 | 540 (plancher, défilement vertical de 24px max) | 35px |
| 1366×768 | 1366×650 | ~585px | ~37px |
| 1366×768 en plein écran (F11) | 1366×768 | ~700px | ~45px |
| 1920×1080 | 1920×950 | ~855px | ~55px |
| 2560×1440 | | 900 (plafond) | ~58px |

Sur un portable 1366×768, la fenêtre normale donne environ 585px. Pour atteindre 600-720px, l'en-tête propose un bouton **« Plein écran »** (API Fullscreen), et l'écran Réglages le rappelle. On ne réduit pas les pions en dessous de 35px.

#### Coordonnées (notation française)

- Lignes **A à O** dans la gouttière gauche ; colonnes **1 à 15** dans la gouttière haute. Lexend 500, `max(12px, calc(var(--cell) * 0.34))`, `--coord-ink`.
- La ligne et la colonne de la case focalisée ou survolée sont mises en gras, avec un fond `--c-primary-soft` sur la coordonnée. Cela aide à lire « H8 ».
- Notation des coups : **ligne puis colonne = horizontal** (« H4 RAVIER ») ; **colonne puis ligne = vertical** (« 4H RAVIER »).

#### Cases bonus (structure classique ; H8 = étoile centrale)

| Type | Classe | Fond | Libellé | Encre libellé |
|---|---|---|---|---|
| Simple | `.mdl-cell` | `--cell-bg` | aucun | |
| Mot compte triple | `--mt` | `--cell-mt` | « MT » | `--cell-mt-ink` |
| Mot compte double | `--md` | `--cell-md` | « MD » | `--cell-md-ink` |
| Lettre compte triple | `--lt` | `--cell-lt` | « LT » | `--cell-lt-ink` |
| Lettre compte double | `--ld` | `--cell-ld` | « LD » | `--cell-ld-ink` |
| Étoile centrale (H8) | `--md --star` | `--cell-md` | étoile SVG à 5 branches, 55 % | `--cell-md-ink` |

- Libellé : Lexend 700, `max(11px, calc(var(--cell) * 0.30))`, centré, espacement de lettres 0.04em. Sous 38px de case, on garde le libellé : il reste lisible à 11-12px en gras sur fond saturé.
- Infobulle native au survol d'une case bonus vide : « Mot compte triple », etc.
- Une case occupée affiche le pion, qui masque le bonus. Le bonus déjà consommé n'est plus compté (règle) ; inutile de le rappeler visuellement.

#### États de case

| État | Rendu |
|---|---|
| Survol (case vide, mode saisie) | fond éclairci de 8 %, curseur `pointer` |
| Curseur de saisie | bordure intérieure 3px `--c-primary` + **flèche** SVG (→ ou ↓) en `--c-primary`, 45 % de la case, collée au bord droit (→) ou bas (↓) |
| Case de départ cible du glisser | bordure 3px `--c-primary`, fond `--c-primary-soft` |
| Coup survolé (corrigé) | pions fantômes `--ghost` sur les cases du coup + contour continu 3px `--c-primary` autour de l'ensemble |
| Case chaude marquée (exercice 11) | pastille numérotée 1/2/3 (cercle 60 %, `--tile-hot-ring`, chiffre blanc) |
| Zone révélée (exercice 11) | contour 3px pointillé `--c-success` (trouvée) ou `--c-ink-2` (manquée), avec un libellé de score dans un badge au-dessus |

#### Accessibilité du plateau

- `role="grid"`, cellules `role="gridcell"`, `aria-label="H8, mot compte double, étoile, vide"` / `"H8, lettre A posée"`.
- Un seul tabstop pour le plateau (roving tabindex), flèches pour se déplacer.
- Pendant la saisie, une région `aria-live="polite"` annonce : « Curseur en H4, horizontal ».

### 3.6 Saisie d'un coup (sur plateau) : comportement détaillé

Composant `MoveInput` : orchestre `Board`, `Rack`, `NotationField` et `MoveStatus`. État zustand `useMoveDraft` : `{ anchor, direction, placed: Tile[], notation }`.

1. **Clic sur une case vide** → elle devient le curseur, direction **horizontale** par défaut (flèche →).
2. **Re-clic sur la même case** ou **Espace** → la direction bascule (→ ↔ ↓). Re-clic tant qu'aucune lettre n'est posée.
3. **Frappe d'une lettre (A-Z)** → le pion correspondant quitte le chevalet et se pose au curseur. Le curseur avance dans la direction en **sautant les cases déjà occupées**. Les lettres accentuées tapées (é, è, ç…) sont normalisées en lettre de base.
   - Si la lettre n'est pas au chevalet et qu'un joker est disponible → le joker est utilisé automatiquement avec cette lettre (rendu `--joker`).
   - **Maj + lettre** → force l'usage du joker même si la lettre est présente.
   - Si la lettre est absente et qu'il n'y a pas de joker → rien n'est posé ; message en ligne dans `MoveStatus` (pas de secousse ni de son d'erreur) : « Il n'y a pas de « K » sur votre chevalet. »
   - Si le curseur sort du plateau → message : « Vous êtes au bord du plateau. »
4. **Retour arrière** → retire le dernier pion provisoire (il revient à sa place d'origine dans le chevalet) ; le curseur recule.
5. **Échap** → 1er appui : retire tous les pions provisoires ; 2e appui : enlève le curseur.
6. **Entrée** → valide le coup (équivalent du bouton « Valider le coup »).
7. **Flèches** → déplacent le curseur quand aucun pion provisoire n'est posé ; ensuite elles sont ignorées pour éviter les poses éparpillées.
8. **Clic sur un pion provisoire** → il retourne au chevalet.
9. **Glisser-déposer** possible à tout moment, y compris en mélangeant avec la frappe. Les pions glissés ne doivent former qu'une ligne ; sinon, voir l'affichage de `MoveStatus` ci-dessous.

**Champ notation (`NotationField`)**, sous le chevalet, replié par défaut (« Saisir en notation ») et mémorisé ouvert si elle l'utilise :
- Libellé : « Notation (ex. : H4 RAVIER ou 4H RAVIER) ». Placeholder : « H4 RAVIER ».
- Pendant la frappe, le coup s'affiche en pions fantômes sur le plateau dès que le format est reconnu. Les minuscules désignent un joker ; les lettres déjà sur la grille peuvent être tapées entre parenthèses ou en clair.
- Format non reconnu : sous le champ, « Format attendu : une case (H4 ou 4H), une espace, puis le mot. »
- Entrée dans ce champ = valider le coup.

**Ce qui s'affiche en direct (`MoveStatus`)**, sous le chevalet :
- **Score provisoire : affiché** (réglage « Afficher le score provisoire », activé par défaut). En Duplicate, compter ses points fait partie du jeu ; le score ne révèle pas la validité. Texte : « Score provisoire : 32 points ». Il s'affiche dès que la pose est géométriquement correcte.
- **Validité des mots formés : jamais affichée avant validation.** Ce serait une aide à la recherche, contraire au principe « chercher avant de montrer ».
- **Erreurs de géométrie : affichées** en ton neutre (`--c-ink-2`, icône info), car elles ne trahissent rien :
  - « Les lettres doivent être sur une même ligne ou une même colonne. »
  - « Il y a un trou entre vos lettres. »
  - « Votre mot doit toucher une lettre déjà posée. »
  - « Le premier mot doit passer par l'étoile centrale (H8). »
- Bouton « Valider le coup » désactivé tant que la pose est incorrecte, avec la raison affichée juste au-dessus.

**Après validation d'un mot non valide :**
- Puzzle du jour, Dimanche, Cases chaudes : modale douce « Ce coup forme un mot qui n'est pas dans l'ODS : « RAVIERS ». Vous pouvez le corriger une fois. » Boutons [Corriger mon coup] (primaire) / [Le maintenir (0 point)]. La 2e tentative invalide est notée 0.
- Duplicate express : comme en club, **le coup vaut 0** par défaut (réglage « Autoriser une correction en Duplicate », désactivé par défaut). Message dans le corrigé : « Ce coup n'était pas valide : « RAVIERS » n'est pas dans l'ODS. Il compte 0. »
- Le mot invalide proposé est ajouté au carnet avec l'étiquette « piège » ; il nourrira Validité éclair.

### 3.7 Timer : `Timer` / `.mdl-timer`

```
  2:14  ▕██████████████░░░░░░░░▏  [ ❚❚ Pause  3 ]
```

- Composant **désactivable globalement** (Réglages → Chronomètre : désactivé par défaut). Désactivé, il n'est pas rendu du tout : on ne montre pas un « chrono off ».
- Barre calme : hauteur 8px, rayon pill, fond `--c-line`, remplissage `--c-primary` à 70 % d'opacité, se vide de gauche à droite. Transition linéaire, sans saccade (mise à jour toutes les 250ms).
- Temps restant : `--fs-md`, Lexend, chiffres tabulaires, `--c-ink-2`, format `m:ss`.
- À 20 % restant : le remplissage passe à `--c-warning` à 70 %. **Jamais de rouge, jamais de clignotement, jamais de son.** Une seule annonce lecteur d'écran : « Il reste 30 secondes ».
- À 0 : la barre reste vide et le texte devient « Temps écoulé ». **Le jeu ne se bloque pas** : elle peut encore valider. Le coup est alors marqué « hors temps » (petit badge neutre dans le corrigé) et compte normalement dans le % du top. Le chrono est un repère, pas une sanction.
- Bouton **Pause** (touche `3`) : met en pause et **floute le plateau et le chevalet** (`filter: blur(8px)`), avec la carte « En pause. [Reprendre 3] ». Cela évite de chercher pendant la pause.
- Rôle : `role="timer"`, `aria-live="off"` (annonces ponctuelles seulement).

### 3.8 ProgressBar : `ProgressBar` / `.mdl-progress`

- Variante **linéaire** : hauteur 12px, rayon pill, fond `--c-line`, remplissage `--c-primary`. Libellé texte toujours à côté (« 3 sur 5 », « 87 % »). `role="progressbar"` avec `aria-valuenow`.
- Variante **étapes** (`.mdl-progress--steps`, séance et dimanche) : segments de 40×10px séparés de 6px. Fait = `--c-primary`, en cours = `--c-primary` à 40 % avec bordure, à venir = `--c-line`. Texte au-dessus : « Étape 2 sur 4 ».
- Variante **maîtrise** (paliers) : barre avec un trait vertical à 90 % (repère de déblocage), légende « Débloque le palier suivant à 90 % ».

### 3.9 Badge : `Badge` / `.mdl-badge`

- Hauteur 28px, padding 0 12px, rayon pill, `--fs-sm`, gras, icône 16px optionnelle.
- Variantes : `neutral` (fond `--c-paper-2`, texte `--c-ink-2`) ; `info` (fond `--c-primary-soft`, texte `--c-primary`) ; `success` (fond `--c-success-soft`, texte `--c-success`, icône ✓) ; `error` (fond `--c-error-soft`, texte `--c-error`, icône ×) ; `warning` (fond `--c-warning-soft`, texte `--c-warning`) ; `ods-in` (« Entré ODS 9 », fond `--c-success-soft`) ; `ods-out` (« Sorti ODS 9 », fond `--c-error-soft`, texte barré interdit) ; `level` (« Club », bordure 1px `--c-primary`).
- Les badges ne sont pas cliquables. Pour filtrer, utiliser `FilterChip` (même look, hauteur 44px, `aria-pressed`).

### 3.10 Toast : `Toast` / `.mdl-toast`

- Pour les confirmations secondaires uniquement : « Ajouté au carnet », « Réglage enregistré ». **Aucun résultat d'exercice ne passe par un toast.**
- Position : en bas au centre, 24px au-dessus du bord ; largeur max 560px ; fond `--c-ink`, texte `--c-paper`, `--fs-md`, rayon `--r-md`, ombre `--sh-3`, padding 16px 24px, icône 24px à gauche, bouton « Annuler » optionnel (texte souligné, couleur `#F6E2D6`).
- Durée : **6 secondes minimum**, en pause au survol et au focus. Une seule à la fois (file d'attente). `role="status"`, `aria-live="polite"`.

### 3.11 Modal : `Modal` / `.mdl-modal`

- Superposition `--c-overlay`. Panneau `--c-surface`, rayon `--r-lg`, `--sh-3`, largeur 640px (variante `lg` : 880px), padding 32px.
- En-tête : titre `--fs-xl` gras, bouton « Fermer » texte + × en haut à droite. Pied : actions alignées à droite, primaire à droite.
- Focus piégé ; focus initial sur le premier élément actif, ou sur le titre si c'est une information ; Échap ferme (sauf modale de confirmation destructive, qui exige un choix) ; le focus revient au déclencheur.
- Ne jamais empiler deux modales.
- **Modale « Lettre du joker »** : titre « Quelle lettre pour le joker ? », grille 7 colonnes de boutons 56×56 A-Z (Lexend 700, `--fs-lg`). Taper la lettre au clavier fonctionne aussi. [Annuler].
- **Modale de confirmation** : titre en question (« Révéler la solution ? »), une phrase de conséquence (« Ce coup sera compté comme révélé. »), boutons [Révéler] primaire / [Continuer à chercher] secondaire. Focus initial sur « Continuer à chercher ».

### 3.12 Tabs : `Tabs` / `.mdl-tabs`

- Onglets de hauteur 52px, `--fs-md`, padding 0 20px. Actif : texte `--c-ink` gras + soulignement 4px `--c-primary`. Inactif : `--c-ink-2`. Survol : fond `--c-primary-soft`.
- `role="tablist"`, flèches gauche/droite pour naviguer, activation automatique.
- Compteur optionnel : « À revoir (12) ».

### 3.13 ExerciseShell : `ExerciseShell` / `.mdl-ex`

Gabarit commun de **tous** les exercices. Deux dispositions.

**A. Avec plateau** (`layout="board"`) : plateau à gauche, panneau à droite.

```
┌ En-tête global (64px) ───────────────────────────────────────────────────────────────────────┐
├──────────────────────────────────────────────────────────┬───────────────────────────────────┤
│  ┌──────────────────────────────────────────────────┐    │ ← Quitter            Coup 3 sur 10│  .mdl-ex__top
│  │                                                  │    │ PUZZLE DU JOUR · Club             │  eyebrow
│  │                 PLATEAU 15×15                    │    │ Trouvez le meilleur coup.         │  .mdl-ex__prompt (--fs-lg)
│  │              (--board-size, carré)               │    │ 2:14 ▕██████████░░░░▏ [❚❚ Pause 3]│  Timer (optionnel)
│  │                                                  │    │ ┌───────────────────────────────┐ │
│  │                                                  │    │ │ R  A  V  I  E  R  ?           │ │  Rack
│  │                                                  │    │ └───────────────────────────────┘ │
│  │                                                  │    │ [Mélanger 1] [A→Z 2]              │
│  │                                                  │    │ Score provisoire : 32 points      │  MoveStatus
│  │                                                  │    │ ▸ Saisir en notation              │
│  │                                                  │    │                                   │
│  │                                                  │    │ ─────────────────────────────────  │
│  └──────────────────────────────────────────────────┘    │ [  Valider le coup  Entrée  ]     │  .mdl-ex__actions (sticky bas)
│                                                          │ [Indice] [Passer]                 │
└──────────────────────────────────────────────────────────┴───────────────────────────────────┘
```

**B. Sans plateau** (`layout="center"`) : colonne centrée de 880px max.

```
┌ En-tête global ──────────────────────────────────────────────────────────────────────────────┐
│ ← Quitter                                                         Mot 4 sur 20 ▕███░░░░░░░▏ │  .mdl-ex__top
│                                                                                              │
│                         TIRAGES FRÉQUENTS · 7 lettres                                        │  eyebrow
│                    Trouvez tous les mots avec ces 7 lettres.                                 │  consigne
│                                                                                              │
│                         [ zone d'exercice, centrée ]                                         │  .mdl-ex__stage
│                                                                                              │
│                ──────────────────────────────────────────────────                            │
│                  [Indice]   [Révéler]          [  Valider  Entrée ]                          │  .mdl-ex__actions
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```

Règles :
- `.mdl-ex__top` : bouton discret « ← Quitter » à gauche (confirmation seulement si une progression serait perdue : « Quitter l'exercice ? Votre progression dans cet exercice ne sera pas enregistrée. » [Quitter] [Rester]). Progression à droite.
- Eyebrow = nom de l'exercice + niveau ; consigne = **une phrase, à l'impératif, vouvoiement**.
- `.mdl-ex__actions` : action primaire à droite (layout B) ou en pleine largeur en haut du bloc (layout A) ; secondaires à gauche ou dessous. Raccourcis affichés en `kbd`.
- Slot `feedback` entre zone et actions, pour le retour immédiat (§3.15).
- Slot `confidence` (curseur sûre / pas sûre, §3.16) juste au-dessus de l'action primaire, si activé.
- Après la phase de recherche, la même coquille accueille le **corrigé** (le panneau droit est remplacé par `Correction`).

Props suggérées : `title, level?, prompt, progress?{current,total}, timer?{seconds,onExpire}, layout, onQuit, children, actions, feedback?, confidence?`.

### 3.14 ResultSummary : `ResultSummary` / `.mdl-result`

```
┌───────────────────────────────────────────────────────────────┐
│  BILAN · DUPLICATE EXPRESS                                     │
│                                                                │
│      87 %  du top                                              │  --fs-3xl, Lexend 700, --c-ink
│      612 points sur 703                                        │  --fs-lg, --c-ink-2
│      ▕█████████████████████████░░░░▏                           │
│                                                                │
│  ✓ 6 tops sur 10    · 2 scrabbles sur 3    · Meilleur : 41 pts │  ligne de faits (Badges)
│                                                                │
│  [ Voir le corrigé coup par coup ]   [ Rejouer ]   Accueil     │
└───────────────────────────────────────────────────────────────┘
```

- Le chiffre principal est toujours accompagné de sa base (« 612 points sur 703 »).
- Une phrase d'appréciation sobre selon le seuil :
  - ≥ 95 % : « Remarquable. »
  - 85-94 % : « Très belle partie. »
  - 70-84 % : « Bonne partie. »
  - 50-69 % : « Partie correcte : le corrigé vous montrera où gagner des points. »
  - < 50 % : « Partie difficile. Les coups manqués sont dans votre carnet. »
- Jamais de confettis. Une seule petite animation : le chiffre apparaît en fondu de 320ms, sauf si le mouvement est réduit.

### 3.15 Feedback en ligne : `Feedback` / `.mdl-feedback`

- Bloc de fond `--c-success-soft` / `--c-error-soft` / `--c-paper-2`, bordure gauche 6px de la couleur forte, icône 28px (✓ cercle, × cercle, i cercle), titre gras + une phrase.
- **Les mots « Juste » / « Pas tout à fait » sont toujours écrits** : la couleur ne porte jamais seule l'information.
- `role="status"`, `aria-live="polite"`.
- Son (si activé) : succès = petit « bois » doux (200ms) ; erreur = rien.

### 3.16 Curseur de confiance : `ConfidenceToggle` / `.mdl-confidence`

- Optionnel (Réglages, désactivé par défaut). Contrôle segmenté de 2 boutons de 44px au-dessus de « Valider » : « Je suis sûre » / « Je ne suis pas sûre ». Facultatif : si elle n'en touche aucun, rien n'est enregistré et rien ne la bloque.
- Libellé discret au-dessus, `--fs-sm` `--c-ink-2` : « Avant de valider (facultatif) : ».
- Touches : `S` est réservée à la saisie, donc pas de raccourci clavier ; c'est un contrôle souris volontairement léger. Tab y accède.
- Exploité seulement dans « Ma progression » (§5.17).

### 3.17 Correction (corrigé pédagogique) : `Correction` / `.mdl-correction`

Voir l'écran §5.3. Sous-composants : `MoveList` (liste des coups classés), `WhyTop` (explication), `WordInfo` (définition, rallonges, anagrammes), `ReviewToggle` (« À réviser »).

### 3.18 Flamme : `StreakFlame` / `.mdl-flame`

- Icône flamme SVG maison de 28px, deux tons (`--c-accent` et `#E08A4B`), **statique** (aucune animation). Chiffre Lexend 700 `--fs-lg` + « jours ».
- Bouton dans l'en-tête qui ouvre un `Popover` (pas une modale) de 360px :
```
┌ Votre régularité ───────────────────────────────┐
│  (flamme) 12 jours de suite                      │
│  Cette semaine : 5 jours sur 7                   │
│   L  M  M  J  V  S  D                            │
│   ●  ●  ○  ●  ●  ●  ·      ● joué  ○ gel  · à venir│
│  Gels disponibles : ❄ ❄  (2 au maximum)          │
│  Vous gagnez un gel tous les 7 jours joués.      │
│  Un jour compte dès que vous terminez le puzzle  │
│  du jour ou votre séance.                        │
└──────────────────────────────────────────────────┘
```
- Les jours sont distingués par la **forme** (rond plein, rond creux avec flocon, point) en plus de la couleur.
- Avec l'option « seuil 80 % » activée, la phrase devient « Un jour compte dès que vous obtenez au moins 80 % au puzzle du jour, ou que vous terminez votre séance. »

### 3.19 Autres primitives

- `TextField` : hauteur 56px, `--fs-lg`, bordure 2px `--c-line-strong`, rayon `--r-md`, focus = bordure `--c-primary` + anneau. Libellé toujours visible au-dessus (pas de placeholder seul). Message d'aide ou d'erreur dessous, avec icône.
- `WordInput` (saisie rapide de mots) : `TextField` en Lexend 700 `--fs-xl`, capitales automatiques (`text-transform: uppercase`), `autocomplete="off"`, `spellcheck="false"`, `autocapitalize="characters"`, focus permanent dans l'exercice.
- `LetterGrid` (choix de lettres A-Z) : 13 colonnes × 2 lignes de boutons `aria-pressed` de 56×56. Sélectionné = fond `--c-primary`, texte blanc, et coche en coin (la couleur ne suffit pas).
- `Segmented` : groupe de boutons radio stylés, hauteur 52px.
- `Switch` : piste 56×32px, pastille 26px, libellé à gauche cliquable, état écrit à droite (« Activé » / « Désactivé »).
- `EmptyState` : illustration linéaire monochrome (pion seul, 96px, `--c-line-strong`), titre `--fs-xl`, phrase, une action.
- `Skeleton` : blocs `--c-paper-2` avec pulsation d'opacité 0.6↔1 sur 1,6s (désactivée si mouvement réduit).
- `Kbd` : voir §3.1.
- `Popover` : comme une modale, mais ancré, sans superposition ; fermé par Échap ou clic extérieur.

---

## 4. Navigation et architecture d'information

### 4.1 En-tête global : `AppHeader` / `.mdl-header`

Hauteur 64px, fond `--c-surface`, bordure basse 1px `--c-line`, contenu dans `--content-max`.

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ Maux de lettres   [▣ Puzzle du jour] [▶ Ma séance] [▤ Mon carnet ·12]   (flamme) 12   Plus ▾   ⛶  │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

- Logo à gauche : « Maux de lettres » en Fraunces 600, `--fs-lg`, couleur `--c-ink`, le « x » de « Maux » en `--c-accent`. Il renvoie à l'accueil.
- **Trois boutons principaux** (`.mdl-nav__main`) : hauteur 48px, icône 24px + libellé `--fs-md` gras, padding 0 20px. Actif : fond `--c-primary-soft`, texte `--c-primary`, soulignement 4px. Le carnet affiche un compteur (badge `info`) quand des mots sont à revoir.
- À droite : `StreakFlame`, puis :
  - à 1600px et plus : liens discrets visibles « Tous les exercices », « Ma progression », « Réglages » ;
  - en dessous de 1600px : un bouton « Plus ▾ » ouvrant un menu (items de 52px) avec ces trois entrées et « Atelier » en dernier, séparé.
- Bouton « Plein écran » (icône ⛶ + infobulle, `aria-label="Plein écran"`) ; en plein écran : « Quitter le plein écran ».
- Pendant un exercice, l'en-tête reste visible. Cliquer sur un lien de navigation pendant un exercice déclenche la même confirmation que « Quitter ».

### 4.2 Routes (react-router)

| Route | Écran | Accès |
|---|---|---|
| `/` | Accueil | logo |
| `/puzzle-du-jour` | Puzzle du jour (recherche) | nav principale |
| `/puzzle-du-jour/corrige` | Corrigé du puzzle du jour | après validation |
| `/puzzle-du-jour/historique` | Historique des puzzles | lien depuis le puzzle |
| `/seance` | Prescription de la séance | nav principale |
| `/seance/etape/:n` | Étape n de la séance (héberge l'exercice) | |
| `/seance/bilan` | Bilan de séance | |
| `/carnet` | Carnet : vue d'ensemble + liste | nav principale |
| `/carnet/revision` | Révision du jour | |
| `/exercices` | Tous les exercices | secondaire |
| `/exercices/duplicate` | Duplicate express (config → partie) | |
| `/exercices/duplicate/bilan` | Bilan Duplicate | |
| `/exercices/tirages` | Tirages fréquents | |
| `/exercices/raccords` | Entraîneur de raccords | |
| `/exercices/validite` | Validité éclair | |
| `/exercices/paliers` | Parcours de vocabulaire | |
| `/exercices/paliers/:parcours/:palier` | Palier | |
| `/exercices/cases-chaudes` | Chasse aux cases chaudes | |
| `/exercices/analyse` | Analyse d'après-partie | |
| `/exercices/classique` | Puzzles stratégiques de Classique | |
| `/exercices/dimanche` | Grand puzzle du dimanche | |
| `/exercices/semaine-ods` | Semaine ODS | |
| `/progression` | Ma progression | secondaire |
| `/reglages` | Réglages | secondaire |
| `/atelier` | Atelier (contenu) | menu Plus et bas des Réglages |
| `/bienvenue` | Premier lancement + chargement du dictionnaire | automatique |

Le corrigé d'un coup de Duplicate ou du Dimanche reste dans la route de l'exercice (état interne `phase: 'search' | 'correction'`), pour ne pas casser le bouton Précédent. Le bouton Précédent du navigateur depuis un exercice déclenche la confirmation de sortie si nécessaire.

### 4.3 Stores zustand suggérés

`useSettings` (persist localStorage), `useStreak`, `useNotebook` (carnet + planification SRS), `useProgress` (historique des résultats, niveau Elo), `useDailyContent` (puzzle du jour, thème, séance), `useMoveDraft` (saisie en cours, non persisté), `useDictionary` (statut de chargement). Persistance via IndexedDB pour le dictionnaire et le carnet (taille), localStorage pour les réglages.

---

## 5. Écrans

Conventions des wireframes : `[Bouton]` ; `[[Bouton primaire]]` ; `( )` radio ; `[x]` case à cocher ; `▕██░░▏` barre ; `(flamme)` icône flamme.

### 5.0 Premier lancement et chargement du dictionnaire : `/bienvenue`

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                                                                              │
│                          Maux de lettres                                     │
│              Votre entraînement quotidien au Scrabble.                       │
│                                                                              │
│      Préparation du dictionnaire (ODS, environ 2 Mo)…                        │
│      ▕█████████████████████░░░░░░░░░░░░▏  64 %                              │
│      Cela n'arrive qu'une seule fois. Ensuite, tout fonctionne               │
│      même sans connexion internet.                                           │
│                                                                              │
│      Pendant ce temps, choisissez la taille du texte :                       │
│      ( ) Normal  Aa     (•) Grand  Aa     ( ) Très grand  Aa                 │
│                                                                              │
│                         [[ Commencer ]]  (actif à 100 %)                     │
└──────────────────────────────────────────────────────────────────────────────┘
```

- Barre déterminée (octets reçus / total) ; puis « Mise en ordre des mots… » (indéterminée, max 3 s).
- Erreur : `Feedback` erreur « Le dictionnaire n'a pas pu être chargé. Vérifiez votre connexion internet, puis réessayez. » [[Réessayer]]. Détail technique replié : « Détails pour votre fils ».
- Au lancement suivant, si le dictionnaire est en cache, pas d'écran : accueil direct. Mise à jour silencieuse en arrière-plan.
- Le choix de taille s'applique en direct.

### 5.1 Accueil : `/`

```
┌ En-tête ─────────────────────────────────────────────────────────────────────────────────────────┐
│                                                                                                  │
│  Bonjour.                                                         Mercredi 16 décembre           │  --fs-2xl
│  Thème du jour : les raccords.                                                                   │  --fs-lg --c-ink-2
│                                                                                                  │
│  ┌──────────────────────────────┐ ┌──────────────────────────────┐ ┌──────────────────────────────┐│
│  │ PUZZLE DU JOUR               │ │ MA SÉANCE                    │ │ MON CARNET                   ││
│  │                              │ │                              │ │                              ││
│  │ [mini-plateau 160px]         │ │ 8 minutes                    │ │ 12 mots à revoir             ││
│  │                              │ │ 3 étapes préparées pour vous │ │ aujourd'hui                  ││
│  │ Niveau Club · à faire        │ │                              │ │                              ││
│  │                              │ │                              │ │                              ││
│  │ [[ Jouer le puzzle ]]        │ │ [[ Voir ma séance ]]         │ │ [[ Réviser ]]                ││
│  └──────────────────────────────┘ └──────────────────────────────┘ └──────────────────────────────┘│
│                                                                                                  │
│  (flamme) 12 jours de suite · 5 jours sur 7 cette semaine                                        │
│                                                                                                  │
│  Aussi :  Tous les exercices  ·  Ma progression  ·  Réglages                                     │
│  ┌ Dimanche ───────────────────────────────────────┐  (le dimanche seulement)                    │
│  │ Le grand puzzle du dimanche vous attend : 5 coups enchaînés. [Ouvrir]                         │
│  └─────────────────────────────────────────────────┘                                             │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

- Trois cartes `.mdl-card--hero` égales (grille 3 colonnes, gap 24px, hauteur min 300px). Ce sont les seules grandes actions de l'écran.
- Salutation selon l'heure : « Bonjour. » (5h-18h), « Bonsoir. » (après 18h). Pas de prénom (aucun compte).
- États des cartes :
  - Puzzle déjà fait : « Fait · 92 % du top » + badge success, bouton secondaire « Revoir le corrigé ».
  - Séance terminée : « Séance terminée. À demain ! » + bouton secondaire « Faire une séance libre ».
  - Carnet vide : « Votre carnet est vide pour l'instant. Les mots que vous manquerez viendront ici. » ; rien à revoir : « Rien à revoir aujourd'hui. » + bouton secondaire « Parcourir le carnet ».
- Thème du jour (§5.20) : lundi « les scrabbles secs », mardi « les cases chères », mercredi « les raccords », jeudi « les petits mots », vendredi « les lettres chères (K, W, X, Y, Z) », samedi « la stratégie en Classique », dimanche « le grand puzzle ».

### 5.2 Puzzle du jour : `/puzzle-du-jour`

Layout A (plateau). Avant de commencer : carte de choix de niveau (une seule fois par jour, pré-sélection = niveau suggéré).

```
┌ ExerciseShell layout A ──────────────────────────────────────────────────────────────────────────┐
│ ┌───────────────── PLATEAU préréempli ────────────────────┐ │ ← Quitter          Historique     │
│ │    1  2  3  4  5  6  7  8  9 10 11 12 13 14 15          │ │ PUZZLE DU JOUR · Club             │
│ │ A MT .  .  LD .  .  .  MT .  .  .  LD .  .  MT          │ │ Trouvez le meilleur coup.         │
│ │ B .  MD .  .  .  LT .  .  .  LT .  .  .  MD .           │ │ Le top vaut 86 points.  (option)  │
│ │ …                                                       │ │                                   │
│ │ H MT .  .  LD .  .  .  ☆ .  .  .  LD .  .  MT  (pions)  │ │ ┌───────────────────────────────┐ │
│ │ …                                                       │ │ │  E  N  T  R  A  I  S          │ │
│ └─────────────────────────────────────────────────────────┘ │ └───────────────────────────────┘ │
│                                                             │ [Mélanger 1] [A→Z 2]              │
│                                                             │ Score provisoire : —              │
│                                                             │ ▸ Saisir en notation              │
│                                                             │ Avant de valider (facultatif) :   │
│                                                             │ [Je suis sûre][Je ne suis pas sûre]│
│                                                             │ [[   Valider le coup   Entrée  ]] │
│                                                             │ [Indice]   [Je donne ma langue…]  │
└─────────────────────────────────────────────────────────────┴───────────────────────────────────┘
```

Choix du niveau (carte centrée avant le plateau) :
- Titre : « Puzzle du jour ». Phrase : « Choisissez votre niveau. Nous vous suggérons Club. »
- `Segmented` : « Initié » / « Club » / « Série », chacun avec une ligne d'aide : « Coups courts, une case chère » ; « Scrabbles et cases chères » ; « Tirages exigeants, appuis rares ».
- [[Commencer]]. La case à cocher « Toujours démarrer à ce niveau » est cochée par défaut.

Comportement :
- Option « Afficher la valeur du top » (réglage, activée par défaut, comme dans certains entraînements) : « Le top vaut 86 points. » Désactivée : la ligne disparaît.
- **Indices** (bouton secondaire « Indice », menu à 3 paliers, chacun avec sa confirmation) :
  1. « Le top est un scrabble » / « Le top n'est pas un scrabble » ;
  2. « Le top passe par la ligne H » (zone) ;
  3. « Le top commence en H4 » (case + sens).

  Chaque indice utilisé est noté dans le corrigé (« avec 2 indices ») ; le % reste calculé normalement.
- « Je donne ma langue au chat » (ghost) → confirmation → corrigé avec 0 %. Libellé alternatif plus neutre, au choix du dev : « Voir la solution ».
- Validation → transition directe vers le corrigé (§5.3). Score : `% du top = score / top × 100`, arrondi à l'unité.
- Un seul essai noté par jour. Le rejouer est possible (« Rejouer pour le plaisir »), mais seul le premier essai compte pour la flamme et l'historique.
- Historique (`/puzzle-du-jour/historique`) : tableau simple, 30 derniers jours. Colonnes : Date · Niveau · Votre coup · Points · Top · % du top · [Revoir]. Moyenne 30 jours en tête : « Moyenne sur 30 jours : 84 % du top ».

### 5.3 Corrigé pédagogique : composant `Correction` (puzzle, duplicate, dimanche, cases chaudes)

Le plateau reste à gauche ; le panneau droit devient le corrigé, défilable, avec en-tête et actions fixes.

```
┌──────────────────────────────────────────────────────────────┬─────────────────────────────────────┐
│ ┌──────────── PLATEAU ────────────┐                          │ CORRIGÉ                             │
│ │ (votre coup : pions en place,   │                          │ Votre coup : 4H RENTAIS  74 pts     │
│ │  liseré --last)                 │                          │ ▕██████████████████░░░▏ 86 % du top │
│ │ (coup survolé : pions fantômes  │                          │ ─────────────────────────────────── │
│ │  + contour primaire)            │                          │ Les meilleurs coups                 │
│ │                                 │                          │  1  H4 RATINES ★ top     86  —      │
│ │                                 │                          │  2  4H RENTAIS (vous)    74  −12    │
│ │                                 │                          │  3  H2 TSARINE           71  −15    │
│ │                                 │                          │  4  …                               │
│ └─────────────────────────────────┘                          │ [Voir les 10 coups ▾]               │
│                                                              │ ─────────────────────────────────── │
│                                                              │ Pourquoi RATINES est le top         │
│                                                              │ • Scrabble : 50 points de prime.    │
│                                                              │ • Il passe par le mot compte        │
│                                                              │   triple en H15 (case cible).       │
│                                                              │ • Raccord : son S final transforme  │
│                                                              │   RIEN en RIENS.                    │
│                                                              │                                     │
│                                                              │ ─────────────────────────────────── │
│                                                              │ RATINES                             │
│                                                              │ De ratiner : friser le poil d'une   │
│                                                              │ étoffe. — Wiktionnaire              │
│                                                              │ Rallonges : RATINE·E·S…             │
│                                                              │ Anagrammes : ENTRAIS, RENTAIS,      │
│                                                              │ SATINER, TANISER, TARINES, TRAINES, │
│                                                              │ TSARINE                             │
│                                                              │ [☐ À réviser]  (coché d'office si   │
│                                                              │                 coup manqué)         │
│                                                              │ [[ Continuer  Entrée ]]             │
└──────────────────────────────────────────────────────────────┴─────────────────────────────────────┘
```

Détails :
- **Bandeau de résultat** : « Votre coup : 4H RENTAIS · 74 points » puis ProgressBar + « 86 % du top ». Variantes :
  - top trouvé : `Feedback` succès « Juste. Vous avez trouvé le top ! » ;
  - top à égalité de points : « Juste. Votre coup vaut autant que le top. » (compte 100 %) ;
  - coup invalide : `Feedback` erreur « Ce coup n'était pas valide : « RAVIERS » n'est pas dans l'ODS. Il compte 0. » ;
  - révélé : « Solution révélée. » (neutre).
- **Liste des coups (`MoveList`)** : top + 5 coups visibles, puis « Voir les 10 coups ». Chaque ligne fait 52px : rang, notation (Lexend, joker en minuscule et couleur joker), étiquettes (« top » badge info avec ★ ; « vous » badge neutral ; « scrabble » badge neutral), points alignés à droite, écart (« −12 ») en `--c-ink-2`.
  - **Survol ou focus d'une ligne → le coup s'affiche en pions fantômes sur le plateau** (contour primaire), et la ligne prend un fond `--c-primary-soft`. Hors survol, on revient au top affiché.
  - Clic → épingle l'affichage (ligne marquée « affiché sur le plateau »). Flèches ↑/↓ pour parcourir la liste au clavier.
- **« Pourquoi … est le top » (`WhyTop`)** : 2 à 4 puces générées selon les caractéristiques, chacune avec une icône :
  - « Scrabble : 50 points de prime. »
  - « Il passe par la case cible : mot compte triple en H15. » (la case est surlignée sur le plateau au survol de la puce)
  - « Il utilise un raccord : le S en H15 transforme RIEN en RIENS. »
  - « Le K en lettre compte double vaut 20 points à lui seul. »
  - « Il est collé à une lettre existante et marque aussi sur 2 petits mots (« AS », « TE »). »
  - « Votre coup était le bon mot, mais à une autre place : en H4, il valait 12 points de plus. » (mauvais placement)
- **Fiche mot (`WordInfo`)** pour le top (et pour le coup survolé épinglé) :
  - Définition courte : 2 lignes max, puis « Lire la suite sur le Wiktionnaire » (lien externe, nouvel onglet). Source toujours indiquée « — Wiktionnaire ».
  - Chargement : `Skeleton` de 2 lignes + « Recherche de la définition… ». Erreur ou absence : « Définition indisponible pour le moment. » + lien Wiktionnaire. Pas de cache visible ; mettre en cache dans IndexedDB.
  - Rallonges (lettres qui se rajoutent devant/derrière) : « Devant : —  · Derrière : S » ; anagrammes : liste en Lexend.
- **`ReviewToggle` « À réviser »** : case à cocher de 44px. **Cochée automatiquement** si le top a été manqué ; libellé « Ajouter RATINES à mon carnet ». Toast à la (dé)coche : « RATINES est dans votre carnet. » + « Annuler ».
- **Action** : « Continuer » (duplicate, dimanche) ou « Terminer » (puzzle du jour → retour à l'accueil avec la carte à jour). Secondaire : « Voir l'historique ».

### 5.4 Duplicate express : `/exercices/duplicate`

**Configuration** (carte centrée, layout B) :
```
  DUPLICATE EXPRESS
  Une partie de Duplicate courte, jouée seule. Après chaque coup, on joue le top.

  Longueur      ( ) 8 coups   (•) 10 coups   ( ) Partie complète
  Chronomètre   (•) Sans      ( ) 3 min par coup   ( ) 2 min   ( ) 5 min
  Niveau        (•) Club (suggéré)  ( ) Initié  ( ) Série

  [[ Commencer la partie ]]
```
(Le chrono reprend le réglage global par défaut ; il est modifiable ici pour cette partie.)

**Partie** : layout A, comme le puzzle, avec en plus dans le panneau :
- en tête : « Coup 3 sur 10 » + ProgressBar étapes ;
- ligne de score cumulée : « Votre total : 186 · Top cumulé : 214 · 87 % » (`--fs-md`, `--c-ink-2`) ;
- Timer si activé ;
- actions : [[Valider le coup Entrée]] ; secondaire [Passer ce coup] (confirmation : « Passer ce coup ? Il comptera 0 point. ») ; pas d'indice en Duplicate (c'est une épreuve). Une note sous les actions l'explique : « En Duplicate, pas d'indice : c'est comme en club. »
- Après validation : `Correction` en version compacte (top + 5 coups, WhyTop, pas de définition dépliée par défaut : « Voir la définition ▾ »). Le **top est posé sur le plateau** (animation de pose 200ms) avec le liseré `--last`, et le tirage suivant est complété. Bouton [[Coup suivant Entrée]].

**Bilan** : `/exercices/duplicate/bilan`
```
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│  BILAN · DUPLICATE EXPRESS · 10 coups                                                        │
│  87 % du top            612 points sur 703          Très belle partie.                       │
│  ▕███████████████████████████████████████████░░░░░░▏                                         │
│                                                                                              │
│  Où sont passés les 91 points manquants                                                      │
│  ┌──────────────────────────────┬──────────┬────────────────────────────────────┐           │
│  │ Scrabble manqué              │ −58 pts  │ ▕████████████████▏  2 coups        │           │
│  │ Case chère ratée             │ −21 pts  │ ▕██████▏            3 coups        │           │
│  │ Mauvais placement            │ −12 pts  │ ▕███▏               1 coup         │           │
│  │ Mot invalide ou inconnu      │   0 pt   │                     aucun          │           │
│  └──────────────────────────────┴──────────┴────────────────────────────────────┘           │
│  Conseil : votre séance de demain commencera par des scrabbles secs.                         │
│                                                                                              │
│  Coup par coup                                                                               │
│  N°  Tirage    Votre coup        Pts   Top               Pts   Écart  Type                   │
│  1   EIRSTU+?  H4 RUInEST         74   H4 RUInEST         74    —     ✓ top                  │
│  2   …         8D CAR            12   …                  33   −21    Case chère ratée [Voir] │
│  …                                                                                           │
│  [[ Revoir les coups manqués ]]   [ Rejouer une partie ]   Accueil                            │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```
- Catégories (une seule par coup, par priorité) :
  1. **Mot invalide ou inconnu** : coup invalide (0 point) ;
  2. **Scrabble manqué** : le top est un scrabble et le coup joué non ;
  3. **Mauvais placement** : même mot que le top, ou mot du même tirage, mieux placé ailleurs ;
  4. **Case chère ratée** : le top utilise un MT/MD/LT/LD-sur-lettre-chère que le coup joué n'utilise pas ;
  5. sinon « Autre ».
- Les barres sont horizontales, `--chart-1`, avec la valeur écrite. Lignes triées par manque décroissant.
- « Revoir les coups manqués » : parcourt les corrigés des coups non tops, un par un.
- Tous les tops manqués sont ajoutés au carnet automatiquement (toast unique : « 4 mots ajoutés à votre carnet. »).

### 5.5 Tirages fréquents : `/exercices/tirages`

Configuration rapide en haut (Segmented, mémorisée) : « 7 lettres » · « 8 lettres » · « 6 + 1 » · « 7 + 1 ». Chrono facultatif : « Sans » / « 1 min » / « 2 min » / « 3 min ».

**Mode 7 ou 8 lettres (anagrammes)** :
```
┌ layout B ────────────────────────────────────────────────────────────────────────────────┐
│ ← Quitter                                                       Tirage 2 sur 5           │
│              TIRAGES FRÉQUENTS · 7 lettres                                               │
│              Trouvez tous les mots avec ces 7 lettres.                                   │
│                                                                                          │
│              [ A ][ E ][ I ][ N ][ R ][ S ][ T ]       [Mélanger 1] [A→Z 2]             │  Tiles size=word 64px
│                                                                                          │
│              Votre mot : [ RATINES____________ ]  [Proposer Entrée]                      │  WordInput
│              ✓ RATINES : juste.                                                          │  Feedback inline
│                                                                                          │
│              3 sur 7 trouvés  ▕████████░░░░░░░░░▏                                       │
│              ┌───────────────┬───────────────┬───────────────┬───────────────┐          │
│              │ RATINES       │ SATINER       │ TSARINE       │ ○ ○ ○ ○ ○ ○ ○ │          │
│              │ ○○○○○○○       │ ○○○○○○○       │ ○○○○○○○       │ ○○○○○○○       │          │  emplacements vides
│              └───────────────┴───────────────┴───────────────┴───────────────┘          │
│                                                                                          │
│              [Indice]   [Révéler les mots]                     [[ Tirage suivant ]]      │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```
- Le compteur « 3 sur 7 trouvés » est affiché d'office : c'est demandé, et ce n'est pas une aide à trouver un mot précis.
- Les emplacements manquants sont représentés par des **cases vides de la bonne longueur**, en ordre alphabétique des solutions (option « Montrer les emplacements », activée par défaut ; elle donne seulement la longueur, identique ici).
- Retours en ligne (sous le champ, 4 secondes, puis estompés) :
  - juste : « ✓ RATINES : juste. » (le mot rejoint la liste, en fondu) ;
  - déjà trouvé : « Vous avez déjà trouvé RATINES. » ;
  - mauvaises lettres : « Ce mot n'utilise pas exactement les lettres du tirage. » ;
  - non valide : « × RATINAS n'est pas dans l'ODS. » (les tentatives plausibles sont gardées comme pièges pour Validité éclair).
- Le champ garde le focus et se vide après chaque proposition. Saisie rapide, sans clic.
- Indice (paliers) : 1. « Un mot commence par T. » 2. « Un mot se termine par -INES. » 3. une lettre placée « T _ _ _ _ _ E ».
- Révéler → confirmation → les mots manquants apparaissent dans leurs emplacements, en **italique, encre `--c-ink-2`, avec une icône « œil »** et le badge « non trouvé ». Ils sont ajoutés au carnet (toast).
- Fin (tout trouvé ou révélé) : `Feedback` « Bravo, vous avez trouvé les 7 mots. » ou « Vous avez trouvé 5 mots sur 7. Les 2 autres sont dans votre carnet. » Temps affiché si chrono : « en 1 min 12 ».
- Clic sur un mot trouvé → `Popover` `WordInfo` (définition).
- Tirage sans solution (possible en 8 lettres) : le message « Aucun mot avec ces 8 lettres. » est volontairement proposé de temps en temps. Bouton « Il n'y en a pas » (touche `0`) ; dans ce cas, compteur « ? solutions » non affiché.

**Mode 6+1 / 7+1 (une lettre en plus)** :
- Consigne : « Ajoutez une lettre à ces 7 lettres et trouvez tous les mots de 8 lettres. »
- Tirage affiché + un pion « + ? » `--blank` avec liseré accent.
- Saisie : l'utilisatrice tape le mot de 8 lettres ; l'app déduit la lettre ajoutée.
- Liste groupée par lettre ajoutée :
```
   12 mots possibles avec 6 lettres ajoutées différentes · 4 trouvés
   + C   CRÉATINS? ……  ○○○○○○○○                      (exemples)
   + E   ……
   + L   ○○○○○○○○  ○○○○○○○○
   + ?   (groupes encore inconnus repliés : « 2 autres lettres »)
```
  Par défaut, seules les lettres déjà découvertes apparaissent comme groupes ; les autres sont résumées « encore 3 lettres à découvrir ». Option d'indice 1 : « Montrer les lettres possibles » (fait apparaître les groupes vides + C, + E…).
- Retour juste : « ✓ RENTRAIS : juste, avec un R en plus. »

### 5.6 Entraîneur de raccords : `/exercices/raccords`

```
┌ layout B ────────────────────────────────────────────────────────────────────────────────┐
│ ← Quitter                                                           Mot 3 sur 10         │
│              RACCORDS                                                                    │
│              Quelles lettres peut-on ajouter à ce mot ?                                  │
│                                                                                          │
│                        [?]  R I E N  [?]                                                 │  --fs-display, Lexend
│                                                                                          │
│   Tabs : [ Devant ]  [ Derrière ]  [ Benjamins (3 lettres devant) ]                      │
│                                                                                          │
│   Devant : cliquez les lettres qui forment un mot valide placé devant RIEN.              │
│   ┌──┬──┬──┬──┬──┬──┬──┬──┬──┬──┬──┬──┬──┐                                               │
│   │A │B │C │D │E │F │G │H │I │J │K │L │M │   LetterGrid 56px, aria-pressed               │
│   ├──┼──┼──┼──┼──┼──┼──┼──┼──┼──┼──┼──┼──┤                                               │
│   │N │O │P │Q │R │S │T │U │V │W │X │Y │Z │                                               │
│   └──┴──┴──┴──┴──┴──┴──┴──┴──┴──┴──┴──┴──┘                                               │
│   Sélection : —   (taper une lettre au clavier la sélectionne ou la désélectionne)       │
│                                                                                          │
│                     [Je ne sais pas]                     [[ Vérifier  Entrée ]]          │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```
- Trois onglets, à faire dans l'ordre mais navigables. L'onglet « Benjamins » n'est proposé que si le mot fait 5 à 8 lettres.
- Benjamins : `WordInput` de 3 lettres, Entrée ajoute ; liste des propositions sous forme de puces affichant le mot complet formé (pour le mot affiché XXXXX et le benjamin « ABC » : « ✓ ABCXXXXX »). Compteur « 1 sur 2 trouvés ». Le mot de base des benjamins est en général un mot de 5 à 8 lettres (la consigne de l'onglet le rappelle).
- Résultat par lettre après « Vérifier » :
  - choisie et juste → fond `--c-success`, texte blanc, ✓, et le mot formé en dessous (ex. derrière RIEN : « S » → « RIENS ») ;
  - choisie et fausse → bordure `--c-error`, ×, barrée ;
  - oubliée → bordure 3px pointillée `--c-primary` + libellé « oubliée » sous la grille.

  Résumé : « Devant : 1 sur 2 · Derrière : 1 sur 1 ».
- Si aucune lettre n'existe : la consigne prévoit le cas : « Il se peut qu'aucune lettre ne convienne. » Vérifier sans sélection = réponse « aucune ».
- Ratés → carnet (mini-jeu « raccords »).

### 5.7 Validité éclair : `/exercices/validite`

```
┌ layout B ────────────────────────────────────────────────────────────────────────────────┐
│ ← Quitter                                                    Mot 7 sur 20  ▕███░░░░░▏   │
│              VALIDITÉ ÉCLAIR                                                             │
│              Ce mot est-il valide dans l'ODS ?                                           │
│                                                                                          │
│                              M A O U S                                                   │  --fs-display
│                         ▕████████████░░░░▏   (3 s, optionnel)                            │
│                                                                                          │
│      [[  ✓  Valide   V  ]]                      [[  ×  Pas valide   N  ]]                │  2 boutons 280×88
│                                                                                          │
│      ✓ Juste. MAOUS est valide (familier : gros, imposant). — Wiktionnaire                │  Feedback
│                                                [ Mot suivant  Entrée ]                   │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```
- Les deux boutons ont **le même style** (secondaire large, 88px de haut, `--fs-xl`) pour ne pas suggérer de réponse. Touches **V** (valide) et **N** (non) ; flèches ← / → aussi.
- Chrono de 3 s **optionnel** (réglage « Validité éclair : 3 s / 5 s / sans », défaut sans). À expiration : « Temps écoulé : comptée comme non répondue. » (pas comme fausse), et on passe au mot suivant après Entrée.
- Pièges : mots inventés plausibles (pluriels fautifs, conjugaisons inexistantes, voyelle permutée), mots sortis de l'ODS, et pièges personnels (ses propres propositions invalides).
- Retour : « Juste. » / « Pas tout à fait. » + statut + définition courte si valide, ou forme correcte si piège (« Pas tout à fait. MAOUSE n'est pas valide : le féminin de MAOUS est MAOUSSE. »). Entrée pour continuer (pas d'enchaînement automatique : elle garde la main).
- Bilan : ResultSummary « 17 sur 20 », liste des erreurs, ajout au carnet.

### 5.8 Mon carnet : `/carnet`, et révision : `/carnet/revision`

**Vue carnet** :
```
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│  Mon carnet                                                                                  │
│  Les mots que vous avez manqués reviennent ici, au bon moment.                               │
│                                                                                              │
│  ┌ À revoir aujourd'hui ─────────────────────────────────────────┐                           │
│  │ 12 mots · environ 5 minutes          [[ Réviser maintenant ]] │                           │
│  └───────────────────────────────────────────────────────────────┘                           │
│                                                                                              │
│  Tabs : [ Tous (148) ] [ À revoir (12) ] [ Maîtrisés (63) ] [ ODS 9 (9) ]                    │
│  Rechercher un mot : [______________]   Trier : [Prochaine révision ▾]                        │
│  ┌──────────────┬──────────────────────────┬──────────────────┬───────────────┬────────┐     │
│  │ Mot          │ Origine                  │ Prochaine fois   │ Étiquettes    │        │     │
│  ├──────────────┼──────────────────────────┼──────────────────┼───────────────┼────────┤     │
│  │ RATINES      │ Puzzle du 14 déc.        │ aujourd'hui      │ scrabble      │ [Voir] │     │
│  │ KAWA         │ Validité éclair          │ dans 3 jours     │ Entré ODS 9   │ [Voir] │     │
│  │ ...          │                          │ maîtrisé ✓       │               │        │     │
│  └──────────────┴──────────────────────────┴──────────────────┴───────────────┴────────┘     │
│  [ Ajouter un mot ]                                                                          │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```
- La planification est **invisible** : on montre « aujourd'hui / demain / dans 3 jours / maîtrisé », jamais « J+7 » ni « boîte 3 ».
- Intervalles internes : J+1, J+3, J+7, J+21, J+60, puis « maîtrisé ». Un raté renvoie à J+1. Maximum 20 mots par révision (le reste attend sans culpabiliser : « 8 autres mots attendront demain. »).
- « Voir » → modale `WordInfo` + historique (« Manqué le 14 déc. dans le puzzle du jour ; revu 2 fois ») + [Retirer du carnet] (confirmation, réversible via « Annuler » dans le toast).
- « Ajouter un mot » : champ + « Ajouter » ; vérification de validité ; message « Ce mot n'est pas dans l'ODS. L'ajouter quand même comme piège ? » [Ajouter comme piège] [Annuler].
- État vide : « Votre carnet est vide pour l'instant. Les mots que vous manquez dans les exercices viendront s'y ranger tout seuls. » [Faire le puzzle du jour].

**Révision** (layout B) : enchaîne des mini-jeux selon l'origine du mot :
- **Anagramme à retrouver** : « Retrouvez le mot caché dans ces lettres. » Tirage mélangé, `WordInput`. Indice : première lettre.
- **Raccords** : comme §5.6, version courte (un seul côté).
- **Valide ou pas ?** : comme §5.7, sans chrono (pour les pièges et les mots ODS 9).
- **Mot sur la grille** : rejouer un coup raté (mini-plateau et tirage d'origine) pour les mots venant du puzzle ou du duplicate.
- En-tête : « Révision · 4 sur 12 ». Après chaque réponse : « Juste. Vous le reverrez dans 7 jours. » / « Pas tout à fait. C'était TSARINE. Vous le reverrez demain. »
- Fin : « Révision terminée : 10 sur 12. » + [Retour à l'accueil].

### 5.9 Ma séance : `/seance`

**Prescription** (le cœur : on prescrit, on ne montre pas de tableau de bord) :
```
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│                                                                                              │
│   Votre séance du jour : 8 minutes                                                           │  --fs-2xl
│   Préparée d'après vos derniers résultats.                                                   │
│                                                                                              │
│   ┌──────────────────────────────────────────────────────────────────────────────────────┐  │
│   │ 1  Révision du carnet                                     2 min                      │  │
│   │    6 mots à revoir aujourd'hui.                                                      │  │
│   ├──────────────────────────────────────────────────────────────────────────────────────┤  │
│   │ 2  Tirages fréquents · 7 + 1                              3 min                      │  │
│   │    Parce que vous avez manqué 3 scrabbles cette semaine.                             │  │
│   ├──────────────────────────────────────────────────────────────────────────────────────┤  │
│   │ 3  Chasse aux cases chaudes                               3 min                      │  │
│   │    Thème du mercredi.                                                                │  │
│   └──────────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                              │
│   [[ Commencer la séance ]]       [ Version courte (5 min) ]                                 │
│   Remplacer une étape ▸                                                                      │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```
- 2 à 4 étapes, 5 à 10 minutes au total. Chaque étape a **une raison en une phrase** (transparence sans tableau de bord). Exemples :
  - « Parce que vous avez manqué 3 scrabbles cette semaine. »
  - « Parce que les cases chères vous ont coûté 40 points au dernier Duplicate. »
  - « Pour garder la main sur les mots de deux lettres. »
  - « Thème du mardi. »
- Règle de composition : carnet d'abord (s'il y a des mots), puis 1 ou 2 exercices ciblant la catégorie de manque à gagner la plus forte sur 14 jours, puis le thème du jour. Pas d'exercice identique deux jours de suite.
- « Remplacer une étape » : chaque ligne reçoit un bouton « Remplacer » qui propose 2 alternatives de même durée.
- **Déroulement** : ExerciseShell avec, en plus, un bandeau d'étapes en haut (`ProgressBar--steps`, « Étape 2 sur 3 · Tirages fréquents »). À la fin d'une étape : carte de transition « Étape 2 terminée. Prochaine étape : Chasse aux cases chaudes (3 min). » [[Continuer]] [Arrêter là pour aujourd'hui]. S'arrêter en cours de route compte tout de même pour la flamme, dès qu'une étape est terminée.
- Les durées des exercices de séance sont bornées (nombre d'items fixé) ; ce ne sont pas des chronos.
- **Bilan** (`/seance/bilan`) : « Séance terminée. Merci ! » ; 3 lignes de faits (« 10 mots révisés sur 12 », « 4 scrabbles trouvés sur 6 », « 2 cases chaudes sur 3 ») ; « Demain, nous reviendrons sur les sept-plus-un. » ; [[Retour à l'accueil]].

### 5.10 Parcours de vocabulaire (paliers) : `/exercices/paliers`

```
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│  Parcours de vocabulaire                                                                     │
│  Chaque palier se débloque quand vous maîtrisez le précédent à 90 %.                        │
│                                                                                              │
│  Les petits mots                                                                             │
│  ┌────────────────┐ ┌────────────────┐ ┌────────────────┐                                    │
│  │ Mots de 2      │ │ Mots de 3      │ │ Mots de 3      │                                    │
│  │ lettres        │ │ lettres (A–L)  │ │ lettres (M–Z)  │                                    │
│  │ ▕████████▏|96 %│ │ ▕█████░░░▏|62 %│ │ ⌂ Verrouillé   │                                    │
│  │ ✓ Maîtrisé     │ │ [Continuer]    │ │ À 90 % du      │                                    │
│  └────────────────┘ └────────────────┘ │ palier précédent│                                   │
│                                        └────────────────┘                                    │
│  Les lettres chères (K, W, X, Y, Z) · Conjugaisons rares · Préfixes et suffixes · Packs     │
│  thématiques (cuisine, botanique, régionalismes…)                                            │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```
- Parcours = sections ; paliers = cartes de 220×200 en rangée horizontale (défilement si plus de 5).
- Carte verrouillée : icône cadenas + « Se débloque à 90 % de maîtrise du palier précédent. » + lien discret « Jeter un œil » (aperçu de la liste, sans exercice). Pas de grisé illisible : texte `--c-ink-2`, fond `--c-paper-2`.
- **Palier** : onglets « S'entraîner » / « La liste ».
  - S'entraîner : séries de 15 items, mêlant validité (« AA, valide ? »), complétion (« Quels mots de 2 lettres commencent par K ? » avec LetterGrid) et anagrammes courtes.
  - La liste : tableau compact des mots du palier, mot + définition d'une ligne ; les mots maîtrisés portent ✓.
- Maîtrise = % des mots du palier répondus juste au moins 2 fois de suite à des jours différents.
- Déblocage : `Feedback` succès « Palier maîtrisé : vous débloquez « Mots de 3 lettres (A–L) ». » (pas de modale ni de célébration).

### 5.11 Chasse aux cases chaudes : `/exercices/cases-chaudes`

- Layout A. Consigne : « Repérez les 3 emplacements qui rapportent le plus avec ce tirage. » Sous-consigne `--c-ink-2` : « Cliquez une case par emplacement. »
- Chrono facultatif de 20 s (réglage propre, défaut sans).
- Clic sur une case → pastille numérotée 1, 2, 3 ; re-clic → retire. Au clavier : flèches + Entrée. Liste dans le panneau : « 1. H15 [retirer] · 2. 8D [retirer] · 3. — ».
- [[Valider mes 3 cases]] (actif dès 1 case ; s'il en manque : « Valider avec 2 cases ? »).
- Révélation : les 3 meilleures zones sont entourées et numérotées par rang, avec un badge du meilleur score de la zone (« 86 », « 64 », « 52 ») ; chaque pastille de l'utilisatrice porte ✓ (dans une zone du top 3) ou × ; liste dans le panneau :
  - « ✓ Zone 1 · H15 · RATINES 86 pts — trouvée »
  - « × Zone 2 · 8D · KIWI 64 pts — manquée »

  Survol d'une ligne → coup fantôme sur le plateau. Résultat « 2 sur 3 ». Les zones dont le meilleur coup est un scrabble portent l'étiquette « scrabble ».
- Une zone = ensemble des cases couvertes par les meilleurs coups qui partagent la même case bonus déterminante. Une case cliquée compte si elle appartient à une zone.

### 5.12 Analyse d'après-partie : `/exercices/analyse`

```
┌ layout B ────────────────────────────────────────────────────────────────────────────────┐
│  ANALYSE D'APRÈS-PARTIE                                                                  │
│  Un tirage vous a bloquée en club ? Saisissez-le, nous cherchons ensemble.               │
│                                                                                          │
│  Tirage (7 lettres, ? pour un joker) : [ E I N R S T ? ]   [[ Analyser ]]                │
│                                                                                          │
│  ┌──────────────────────────────────────────────────────────────────────────────────┐   │
│  │ Ce tirage contient 2 scrabbles et 5 sept-plus-un.                                 │   │
│  │ Cherchez-les d'abord, puis révélez.                                               │   │
│  └──────────────────────────────────────────────────────────────────────────────────┘   │
│  Tabs : [ Scrabbles (0 sur 2) ] [ Sept-plus-un (0 sur 5) ]                               │
│  (même zone de recherche que Tirages fréquents)                                          │
│  [Révéler]                                             [ Analyser un autre tirage ]      │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```
- Saisie : 7 lettres, ou 8 en option ; « ? » ou espace = joker. Validation : « Saisissez 7 lettres, avec ? pour un joker. »
- Si rien n'existe : « Aucun scrabble avec ce tirage, et 3 sept-plus-un. Vous n'avez donc rien raté au premier coup ! »
- Au révélé, les mots manqués sont ajoutés au carnet après confirmation : case cochée par défaut « Ajouter les 4 mots non trouvés à mon carnet ».
- Historique en bas : « Vos derniers tirages analysés » (10), cliquables.

### 5.13 Puzzles stratégiques de Classique : `/exercices/classique`

```
┌───────────────── PLATEAU (partie en cours) ───────────┬─────────────────────────────────────┐
│                                                       │ CLASSIQUE · Stratégie               │
│                                                       │ Quel est le meilleur coup ?         │
│                                                       │ Vous : 287 · Adversaire : 301       │
│                                                       │ Reste dans le sac : 14 lettres      │
│                                                       │ Votre chevalet : [E][E][I][U][Q][S][A] │
│                                                       │ ┌──────────────────────────────────┐│
│                                                       │ │ A  10J QUASI       32 pts        ││
│                                                       │ │    Reliquat : E E                ││
│                                                       │ ├──────────────────────────────────┤│
│                                                       │ │ B  Échanger E E U  0 pt          ││
│                                                       │ ├──────────────────────────────────┤│
│                                                       │ │ C  O11 QUE         24 pts        ││
│                                                       │ │    Reliquat : E I S A            ││
│                                                       │ ├──────────────────────────────────┤│
│                                                       │ │ D  …                             ││
│                                                       │ └──────────────────────────────────┘│
│                                                       │ [[ Choisir ce coup  Entrée ]]       │
└───────────────────────────────────────────────────────┴─────────────────────────────────────┘
```
- 3 ou 4 options en cartes radio (`role="radiogroup"`), touches **1 à 4** ou A à D. Survol ou sélection → coup fantôme sur le plateau ; un échange met en évidence les lettres concernées sur le chevalet.
- Le reliquat est toujours écrit.
- Après choix : chaque carte révèle son verdict (« Meilleur choix », « Bon », « Risqué » en badges avec icône) et l'explication développée sous la carte choisie et sous la meilleure :
  - « QUASI marque bien, mais il garde E E et ouvre le mot compte triple en O15 à l'adversaire. »
  - « C'est le meilleur choix : QUE garde un reliquat équilibré (E I S A) et ne donne rien. »

  Les thèmes sont étiquetés : « Reliquat », « Échange », « Défense », « Fin de partie ».
- Pas de % du top ici : résultat « Meilleur choix trouvé » ou « Le meilleur choix était C ».

### 5.14 Grand puzzle du dimanche : `/exercices/dimanche`

- Disponible le dimanche, et rejouable toute la semaine suivante (« Le puzzle de dimanche dernier »).
- Intro : « Le grand puzzle du dimanche. Cinq coups enchaînés, comme une fin de partie de Duplicate. Prenez votre temps : il n'y a pas de chronomètre. »
- Déroulement : Duplicate de 5 coups sur une grille d'auteur ; après chaque coup, corrigé compact ; `ProgressBar--steps` « Coup 2 sur 5 ».
- Corrigé final **commenté** : modèle `Correction`, plus un texte d'auteur par coup (champ `commentaire` du contenu, rédigé dans l'Atelier). Affichage « Le mot de l'auteur » en italique, bordure gauche `--c-accent`.
- Résultat : % du top cumulé ; ajouté à l'historique des puzzles, avec l'étiquette « dimanche ».

### 5.15 Semaine ODS : `/exercices/semaine-ods`

- Bandeau : « Semaine ODS : les mots entrés et sortis avec l'ODS 9. » Mise en avant à l'accueil pendant 7 jours une fois par trimestre, ou à l'initiative de l'Atelier.
- Deux séries :
  - « Encore valide ? » (mots sortis et mots stables) : boutons « Toujours valide » / « N'est plus valide » ;
  - « Nouveau venu ? » (mots entrés vs mots inventés) : « Entré dans l'ODS 9 » / « N'existe pas ».
- Mêmes règles visuelles que Validité éclair, sans chrono par défaut.
- Retour : « Juste. KAWA est entré dans l'ODS 9. » Les mots rencontrés vont au carnet avec le badge `ods-in` ou `ods-out` ; filtre « ODS 9 » dans le carnet.

### 5.16 Tous les exercices : `/exercices`

Grille de cartes (3 colonnes à 1280px, 4 à 1600px et plus), regroupées :
- **Partie** : Duplicate express · Grand puzzle du dimanche · Puzzles de Classique
- **Repérage** : Chasse aux cases chaudes · Analyse d'après-partie
- **Mots** : Tirages fréquents · Raccords · Validité éclair · Parcours de vocabulaire · Semaine ODS

Chaque carte : titre, une phrase (ex. « Trouvez toutes les anagrammes d'un tirage, à votre rythme. »), durée typique (« 3 à 5 min »), dernier résultat (« Mardi : 4 sur 5 »). Le thème du jour porte un badge « Thème du jour ».

### 5.17 Ma progression : `/progression`

```
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│  Ma progression                                         Période : [30 jours ▾]               │
│  Niveau suggéré : Club (1 520)  ▸ Comment est-il calculé ?                                   │
│                                                                                              │
│  ┌ % du top moyen ─────────────────────────┐  ┌ Vitesse d'anagramme ─────────────────────┐  │
│  │ 84 %  (+3 pts sur 30 jours)              │  │ 41 s par tirage de 7 (−6 s)              │  │
│  │  [courbe 30 jours + moyenne mobile]      │  │  [courbe]                                 │  │
│  └──────────────────────────────────────────┘  └──────────────────────────────────────────┘  │
│  ┌ Mots maîtrisés ─────────────────────────┐  ┌ Scrabbles trouvés par type ──────────────┐  │
│  │ 63 mots maîtrisés · 148 au carnet        │  │ Secs (7 lettres)  ▕██████▏  72 %         │  │
│  │  [aire empilée ou courbe cumulative]     │  │ Sept-plus-un      ▕████▏    48 %         │  │
│  │                                          │  │ Avec joker        ▕█████▏   61 %         │  │
│  └──────────────────────────────────────────┘  └──────────────────────────────────────────┘  │
│                                                                                              │
│  Jalons                                                                                      │
│  ✓ Tous les mots de 2 lettres maîtrisés (3 nov.)                                             │
│  ✓ Premier puzzle « Série » à 100 % (21 nov.)                                                │
│  ○ 85 % de moyenne au Duplicate express sur 30 jours  (actuellement 82 %)                    │
│                                                                                              │
│  Calibration (si le curseur sûre / pas sûre est activé)                                      │
│  Quand vous êtes sûre, vous avez raison 92 % du temps. Quand vous hésitez, 58 %.             │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```
- Graphiques SVG maison, 2 colonnes, cartes de 320px de haut. Ligne 3px `--chart-1`, points de 6px, grille `--chart-grid`, axes `--chart-axis` `--fs-sm`. **Chaque graphique a son chiffre clé écrit en gros au-dessus** : le graphique illustre, le chiffre informe. Infobulle au survol (« 12 déc. : 88 % »). Tableau de données accessible caché (`.sr-only`) ou bouton « Voir en tableau ».
- Moins de 5 points de données : `EmptyState` « Encore quelques jours de jeu et votre courbe apparaîtra ici. »
- Jalons : liste de compétences réelles, avec date. Pas de médailles ni de trophées.
- Niveau suggéré : nombre de type Elo (800-2200) traduit en mot : « Initié » < 1300 ≤ « Club » < 1700 ≤ « Série ». Il est mis à jour après chaque puzzle ou duplicate (les puzzles ont aussi un indice de difficulté). « Comment est-il calculé ? » ouvre un popover : « Chaque puzzle a une difficulté. Quand vous dépassez 90 % sur un puzzle plus difficile que votre niveau, il monte un peu ; quand vous êtes sous 60 % sur un puzzle plus facile, il baisse un peu. Vous pouvez toujours choisir un autre niveau. »

### 5.18 Réglages : `/reglages`

Colonne unique de 760px, sections en cartes, **effet immédiat** (pas de bouton Enregistrer ; toast « Réglage enregistré »).

```
  Réglages

  Lecture
    Taille du texte      ( ) Normal Aa   (•) Grand Aa   ( ) Très grand Aa      (cartes radio avec aperçu)
    Contraste            (•) Normal   ( ) Élevé
    Animations           (•) Normales  ( ) Réduites
    Plein écran          [ Passer en plein écran ]  « Conseillé sur un portable : le plateau sera plus grand. »

  Chronomètre
    Chronomètre          [Switch] Désactivé
    Durée par coup (Duplicate)        ( ) 2 min (•) 3 min ( ) 5 min        (visible si activé)
    Validité éclair                   (•) Sans  ( ) 5 s  ( ) 3 s
    Cases chaudes                     (•) Sans  ( ) 20 s

  Jeu
    Afficher le score provisoire      [Switch] Activé
    Afficher la valeur du top au puzzle du jour   [Switch] Activé
    Autoriser une correction en Duplicate          [Switch] Désactivé
    Curseur « sûre / pas sûre » avant de valider   [Switch] Désactivé
    Niveau                            (•) Suggéré automatiquement (Club)  ( ) Toujours Initié ( ) Club ( ) Série

  Régularité
    Un jour compte quand…            (•) je termine le puzzle du jour ou ma séance
                                     ( ) j'obtiens au moins 80 % au puzzle du jour, ou je termine ma séance

  Son
    Sons                             [Switch] Désactivé    [ Écouter un exemple ]

  Mes données
    [ Exporter ma progression ]  [ Importer une sauvegarde ]
    « Vos données restent sur cet ordinateur. Exportez-les de temps en temps pour les garder en sécurité. »
    [ Tout réinitialiser ] (danger → confirmation : « Effacer toute votre progression, votre carnet et votre
      série ? Cette action est définitive. Pensez à exporter d'abord. » [Exporter d'abord] [Tout effacer])

  Pour votre fils
    [ Ouvrir l'Atelier ]   Version 1.0 · Dictionnaire ODS 9 chargé (408 000 mots)
```
- Défauts : texte « Grand », contraste normal, chronomètre désactivé, son désactivé, score provisoire affiché.
- Libellé « Pour votre fils » : à remplacer par « Contenu » si le dev préfère ; c'est l'accès discret à l'Atelier.

### 5.19 Atelier : `/atelier`

Public : le développeur. Densité plus forte acceptée, mais mêmes composants.

```
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│  Atelier                                                [ Importer un fichier ] [ Exporter ] │
│  Tabs : [ Puzzles ] [ Tirages ] [ Listes de mots ] [ Semaine ODS ]                           │
│                                                                                              │
│  Puzzles (12)                                                         [[ Nouveau puzzle ]]   │
│  Titre              Type        Niveau  Programmé le     Top                                 │
│  Fin de partie #3   Dimanche    Série   dim. 20 déc.     H4 RATINES 86   [Modifier] [Suppr.] │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```

**Éditeur de puzzle** (layout A) :
- Plateau en **mode édition libre** : clic sur une case + frappe = lettre posée sans contrainte de chevalet ; flèche de direction identique ; Maj+lettre = joker ; Suppr efface la case. [Vider la grille].
- Panneau : Titre · Type (Puzzle du jour / Dimanche / Cases chaudes / Classique) · Niveau · Date de programmation (facultatif) · Tirage (champ 7 lettres, `?` = joker) · [Calculer le top] → liste des 10 meilleurs coups ; le contrôle « vérifier que la grille est légale » signale les mots invalides de la grille (badge error par mot).
- Pour le Dimanche : 5 tirages successifs + un champ « Commentaire » par coup (textarea, 600 caractères). Pour Classique : scores des joueurs, sac restant, 3 ou 4 options avec explication et verdict.
- [[Enregistrer]] ; [Prévisualiser] (ouvre le puzzle tel que la joueuse le verra).

**Tirages** : liste de tirages (7 ou 8 lettres) avec type et étiquette de thème. **Listes de mots** : textarea un mot par ligne + nom de pack + rattachement à un parcours ; vérification ODS avec rapport (« 3 mots inconnus : … »). **Semaine ODS** : deux listes (entrés / sortis).

**Import / export** : un fichier `maux-de-lettres-contenu-AAAA-MM-JJ.json` (contenu seul) ; la progression de la joueuse est exportée séparément depuis Réglages (`maux-de-lettres-sauvegarde-AAAA-MM-JJ.json`). À l'import : aperçu « 12 puzzles, 40 tirages, 2 listes. 3 éléments existent déjà : [Remplacer] [Garder les deux] [Ignorer] ». Erreur : « Ce fichier n'est pas un fichier Maux de lettres valide. »

### 5.20 Thème du jour et difficulté adaptative (transversal)

- Le thème du jour influence : la phrase d'accueil, une étape de la séance et le tirage du puzzle du jour (ex. le lundi, le top est plus souvent un scrabble sec).
- Le niveau suggéré présélectionne le niveau partout où il y a un choix. Il n'est jamais imposé.

### 5.21 États transverses

| Situation | Message exact | Action |
|---|---|---|
| Dictionnaire non chargé (accès direct à un exercice) | « Le dictionnaire est en cours de préparation… » + barre | attente automatique |
| Puzzle du jour absent (pas de contenu programmé) | « Le puzzle du jour se prépare. » | génération automatique depuis le moteur ; sinon : « Pas de puzzle aujourd'hui. Essayez la chasse aux cases chaudes ? » [Y aller] |
| Hors ligne + définition | « Définition indisponible hors connexion. » | aucune |
| Erreur inattendue (ErrorBoundary) | « Quelque chose s'est mal passé. Votre progression est enregistrée. » | [Revenir à l'accueil] + « Détails pour votre fils » replié |
| Sauvegarde impossible (stockage plein) | « Impossible d'enregistrer votre progression. Exportez une sauvegarde depuis les Réglages. » | Toast persistant + lien |
| Chargement d'un écran | Skeleton de la forme finale, jamais d'écran blanc | |

---

## 6. Interactions clavier globales

Principe : dans les écrans de jeu, **les lettres A-Z servent toujours à jouer**. Les fonctions annexes passent par les chiffres (jamais utilisés au Scrabble) ou par des touches spéciales. Les raccourcis sont **affichés sur les boutons** (`kbd`), et `?` (Maj+,) ou `F1` ouvre l'aide « Raccourcis clavier » (modale, tableau ci-dessous).

### 6.1 Partout

| Touche | Action |
|---|---|
| Tab / Maj+Tab | Parcourir les éléments (ordre logique : consigne → zone → actions) |
| Entrée | Action primaire de l'écran (Valider, Continuer) |
| Échap | Annuler la saisie en cours, fermer une modale ou un popover |
| Alt+1 / Alt+2 / Alt+3 | Puzzle du jour / Ma séance / Mon carnet (avec confirmation si exercice en cours) |
| Alt+0 | Accueil |
| ? ou F1 | Aide des raccourcis (hors champ de saisie de mot) |

### 6.2 Écrans à plateau

| Touche | Action |
|---|---|
| A-Z | Poser la lettre au curseur (depuis le chevalet ; joker auto si besoin) |
| Maj+A-Z | Poser un joker avec cette lettre |
| Espace | Changer le sens (→ / ↓) |
| Flèches | Déplacer le curseur (tant qu'aucune lettre n'est posée) |
| Retour arrière | Reprendre la dernière lettre posée |
| Échap | 1er : retirer les lettres posées ; 2e : enlever le curseur |
| Entrée | Valider le coup |
| 1 | Mélanger le chevalet |
| 2 | Ordre alphabétique |
| 3 | Pause / reprise du chronomètre |
| ↑ / ↓ (dans la liste du corrigé) | Parcourir les coups (affichés sur le plateau) |

### 6.3 Exercices de mots

| Exercice | Touches |
|---|---|
| Tirages, Analyse, Révision anagramme | Frappe libre dans le champ ; Entrée = proposer ; 1 = mélanger ; 0 = « Il n'y en a pas » (si proposé) |
| Raccords | A-Z = cocher/décocher la lettre ; Entrée = vérifier ; ←/→ entre onglets |
| Validité éclair, Semaine ODS | V = valide ; N = pas valide ; ← / → idem ; Entrée = mot suivant |
| Classique | 1-4 = choisir l'option ; Entrée = confirmer |
| Cases chaudes | Flèches + Entrée = poser / retirer une pastille |

Notes : Alt+chiffre est libre dans Chrome et Edge sous Windows. Ne pas utiliser Ctrl+lettre (conflits navigateur). Ne jamais intercepter les touches quand le focus est dans un champ texte, sauf Entrée et Échap.

---

## 7. Écueils à éviter

1. **Aider à chercher sans le vouloir** : montrer la validité des mots en direct, colorer une case « chaude » au survol, trier les emplacements vides par première lettre, afficher la lettre manquante dans un 7+1. Toute aide est un indice demandé et compté.
2. **Le stress temporel** : rouge, clignotement, bip, compte à rebours en gros chiffres, blocage à 0. Le chrono est désactivé par défaut et reste discret.
3. **La couleur seule** : ✓ et × partout, libellés MT/MD/LT/LD, formes différentes pour les jours de la flamme, mots « Juste » / « Pas tout à fait » écrits.
4. **Les petites cibles et le survol obligatoire** : rien d'important n'est accessible uniquement au survol. Le survol du corrigé a son équivalent au clic et au clavier. Les infobulles ne contiennent jamais d'information indispensable.
5. **Les toasts fugaces pour les résultats** et les messages qui disparaissent en moins de 6 secondes. Les résultats vivent dans la page.
6. **L'infantilisation et la gamification gadget** : pas de mascotte, pas de « Super ! », pas de confettis, pas de points d'expérience ni de badges. Une flamme sobre, des jalons de compétence, un vocabulaire de club (top, % du top, scrabble, raccord, benjamin, sept-plus-un, reliquat).
7. **La culpabilisation de la série** : jamais « Vous avez perdu votre série ! ». On écrit : « Votre série reprend aujourd'hui. 23 jours joués ce mois-ci. » Les gels s'utilisent automatiquement.
8. **Copier l'identité Mattel/Scrabble** : pas de vert feutre, pas de rouge vif, pas de logo en pions, et le mot « Scrabble » seulement comme nom commun du coup (« un scrabble »), jamais comme marque dans le titre.
9. **Un plateau trop petit** : ne jamais descendre sous 35px de case ; le plateau a la priorité sur le panneau. Proposer le plein écran sur 1366×768.
10. **Les décalages de mise en page** : le chevalet garde ses emplacements, les boutons ne changent pas de largeur en chargement, les retours en ligne ont une hauteur réservée (min 56px) pour que rien ne « saute » sous la souris.
11. **Les modales en cascade et les confirmations inutiles** : on confirme seulement ce qui fait perdre quelque chose (révéler, passer, quitter un exercice en cours, réinitialiser). Le reste est réversible par « Annuler ».
12. **Le jargon technique** dans l'interface (« SRS », « J+7 », « Elo », « cache », « JSON ») : réservé à l'Atelier et aux « Détails pour votre fils ».
13. **Les textes en dur dispersés** : tout dans `fr.ts`, accords au féminin, vouvoiement vérifié.
14. **Le texte trop clair** : rien sous `--c-ink-3`, et `--c-ink-3` seulement à 16px et plus. Pas de gris sur gris pour les éléments verrouillés.
15. **Oublier le mode « Très grand »** : tester chaque écran en `data-text-size="tres-grand"` à 1280×720. Les consignes passent à la ligne proprement, le panneau s'élargit, rien n'est tronqué par des points de suspension.
