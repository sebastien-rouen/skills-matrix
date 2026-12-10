---
name: Skills Matrix
description: La matrice de compétences d'une équipe, balisée comme un sentier de randonnée.
colors:
  sapin-profond: "#0A2A1C"
  sapin: "#1F7049"
  sapin-fonce: "#165A3A"
  sapin-clair: "#E2F2E8"
  sapin-voile: "#F1F8F3"
  balise: "#F6C700"
  balise-survol: "#E3B800"
  balise-pale: "#FFF6CC"
  sur-balise: "#0A2A1C"
  fond: "#FFFFFF"
  fond-second: "#F6F8F7"
  fond-tiers: "#EEF2EF"
  filet: "#DDE4DF"
  filet-fort: "#C3CDC6"
  texte: "#1F2A23"
  texte-second: "#4F5D55"
  texte-tiers: "#5F6D65"
  niveau-aucun: "#F1F4F2"
  niveau-debutant: "#E6F5B5"
  niveau-intermediaire: "#7DD3A8"
  niveau-confirme: "#157A7D"
  niveau-expert: "#2C3E8F"
  alerte: "#B91C1C"
  alerte-fond: "#FEF2F2"
  attention-texte: "#8A4A06"
  attention-fond: "#FFF8E6"
  appetence: "#C2410C"
typography:
  display:
    fontFamily: "Barlow Condensed, Arial Narrow, Inter, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.04em"
  title:
    fontFamily: "Barlow Condensed, Arial Narrow, Inter, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "0.04em"
  body:
    fontFamily: "Inter, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.25
rounded:
  sm: "2px"
  md: "3px"
  lg: "4px"
  xl: "6px"
  2xl: "8px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "6": "24px"
  "8": "32px"
components:
  button-primary:
    backgroundColor: "{colors.balise}"
    textColor: "{colors.sur-balise}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
  button-primary-hover:
    backgroundColor: "{colors.balise-survol}"
    textColor: "{colors.sur-balise}"
  button-secondary:
    backgroundColor: "{colors.fond}"
    textColor: "{colors.sapin-fonce}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
  nav-link-active:
    backgroundColor: "#134A31"
    textColor: "{colors.fond}"
    rounded: "{rounded.lg}"
  matrix-header:
    backgroundColor: "{colors.sapin-profond}"
    textColor: "{colors.fond}"
    typography: "{typography.title}"
  action-blade:
    backgroundColor: "{colors.balise}"
    textColor: "{colors.sur-balise}"
    typography: "{typography.title}"
  card:
    backgroundColor: "{colors.fond}"
    rounded: "{rounded.xl}"
    padding: "24px"
---

# Design System : Skills Matrix

## Overview

**Étoile du Nord : « Le balisage de randonnée »**

Une équipe progresse comme on marche sur un sentier : on sait où l'on est, où l'on va, et qui connaît le chemin.
L'interface reprend le langage des sentiers balisés : un menu vert sapin, des titres en capitales condensées comme
sur les poteaux des carrefours, et un seul jaune, celui de la balise peinte sur les troncs, pour l'action à faire et
le repère actif. Les niveaux de compétence descendent « du lichen à la nuit » : lime pâle, menthe, bleu-vert lac, bleu nuit.

Le site reste un outil de travail (mode « Operate ») : menu, tableaux, boutons, aucune illustration décorative. Le
caractère se joue dans des détails précis : la marque à deux traits, les en-têtes de la matrice, les actions
prioritaires en lames de poteau directionnel. Rejet explicite : le tableau de bord SaaS générique (bleu, dégradés,
cartes à ombre, emoji en guise d'icônes).

**Caractéristiques clés :**

- Fond blanc, structure en vert sapin, un seul accent jaune balise.
- Niveaux : plusieurs teintes, mais la clarté descend toujours avec le niveau ; le chiffre reste écrit dans chaque case.
- Rouge et orange réservés aux alertes et à l'appétence ; jamais pour coder un niveau.
- Angles nets (2 à 8 px), filets fins, aucune ombre sur ce qui est posé.
- Capitales condensées (Barlow Condensed) pour les titres ; Inter pour tout ce qui se lit.

## Colors

- **Sapin profond** (`#0A2A1C`) : le menu, les en-têtes de la matrice, les titres. La couleur de la forêt dense.
- **Sapin** (`#1F7049`) et ses nuances (`--color-primary-50` à `950`) : liens, sélection, graphiques, onglet actif.
- **Jaune balise** (`#F6C700`) : l'action principale (une par écran), la case active de la matrice, les lames
  d'action, la sélection de texte, le projecteur de la démo. Toujours avec un texte sapin profond (9,6:1).
  **Jamais** de texte jaune sur fond blanc.
- **Neutres gris-vert** (`#F6F8F7` → `#121A15`) : fonds, filets, textes secondaires.
- **Rampe des niveaux « du lichen à la nuit »** : Aucun `#F1F4F2`, Débutant `#E6F5B5` (lime pâle), Intermédiaire
  `#7DD3A8` (menthe), Confirmé `#157A7D` (lac), Expert `#2C3E8F` (nuit). Clarté toujours décroissante (lisible en niveaux
  de gris, à la manière de « viridis »). Contraste chiffre / fond : 6,6 · 7,8 · 7,0 · 5,1 · 9,6. Mêmes valeurs dans `SKILL_LEVELS`
  (`js/utils/helpers.js`) et l'export Excel (`js/services/exporter-xlsx.js`).
- **Alertes** : rouge `#B91C1C` (texte) sur `#FEF2F2` ; ⚠ critique `#FCA5A5` sur les en-têtes sombres.
- **Appétence** : orange brûlé `#C2410C` (personnes motivées, anneau d'appétence), fond `#FFEBD9`.

## Typography

- **Barlow Condensed 700, capitales, interlettrage 0,04 em** : titres de page (2 rem), titres de carte (1,125 rem),
  en-têtes de colonnes de la matrice (0,875 rem), noms de compétence dans les lames d'action, nom du site.
  Police locale (`css/fonts/`, licence SIL OFL).
- **Inter** : tout le reste (corps 1 rem, libellés 0,75 rem au minimum). Police locale, variable.
- Les catégories de la matrice s'écrivent en jaune balise sur sapin, comme la destination sur un poteau.

## Layout

- Menu latéral fixe de 240 px au bureau ; au téléphone (≤ 768 px), en-tête sapin de 64 px et menu en tiroir.
- Espacement sur une base de 4 px (`--space-1` à `--space-16`).
- Matrice : première colonne collante (180 px), en-têtes collants ; au téléphone, Rôle et Groupes se masquent et les
  filtres se replient dans « Filtres et affichage ».
- Grilles de cartes en `auto-fill` / `minmax(min(19rem, 100%), 1fr)` : aucun débordement à 360 px.

## Elevation & Depth

Plat. Ce qui est posé (cartes, tableaux) n'a **aucune ombre** : un filet de 1 px suffit. Une seule ombre, nette et
teintée de sapin, pour ce qui flotte : popins, menus, toasts, dock de la démo (`--shadow-lg`, `--shadow-xl`).

## Shapes

Angles nets comme un panneau de bois peint : 2 à 4 px pour les boutons et les cases, 6 à 8 px pour les cartes et les
popins. Seules formes rondes : pastilles d'initiales, puces, anneaux des indicateurs. La lame d'action est découpée en
flèche (`clip-path`) et pointe vers la compétence à travailler.

## Components

- **Bouton principal** : fond balise, texte sapin profond, demi-gras ; survol `#E3B800`. Un seul par écran
  (« Inviter l'équipe », « Voir la démo guidée », « Créer »).
- **Bouton secondaire** : fond blanc, filet sapin clair, texte sapin ; survol voile sapin.
- **Menu** : fond sapin profond ; lien actif sur `#134A31`, icône en jaune balise ; icônes dessinées en trait
  (`js/components/icons.js`), jamais d'emoji.
- **Marque** : la balise à deux traits (blanc sur jaune), dessinée en SVG (`baliseMark()`), et en bloc sur l'accueil.
- **Matrice** : en-têtes sapin profond en capitales condensées ; case active cerclée de jaune balise et bordée de
  sapin (visible sur les cases claires comme foncées).
- **Lame d'action (signature)** : en-tête de la carte d'action en flèche jaune ; « Urgente » = balise pleine,
  « Moyenne » = balise pâle, le mot reste écrit. Au survol ou au focus, la lame glisse de 2 px (coupé avec
  `prefers-reduced-motion`).
- **Toasts** : fond teinté et filet complet de la couleur du sens, sans barre latérale.
- **Focus** : trait de 2 px sapin profond sur fond clair, jaune balise sur le menu sombre.

## Do's and Don'ts

**À faire**

- Réserver le jaune balise à une seule action par écran, à la case active et aux lames d'action.
- Garder le chiffre dans chaque case de niveau ; la couleur ne porte jamais le sens seule.
- Passer par les jetons (`css/variables.css`) ; une nouvelle couleur s'y ajoute avec son contraste mesuré.
- Écrire les titres en capitales condensées, le texte courant en Inter.

**À éviter**

- Emoji en guise d'icône (menu, titres, boutons) : une icône dessinée de `icons.js`, ou rien.
- Bleu, violet, dégradés, ombres sur des cartes posées, barres de couleur d'un seul côté d'une boîte.
- Rouge ou orange pour un niveau de compétence : ils disent une alerte ou une envie, pas un niveau.
- Classer les personnes (podium, médailles, rangs).
