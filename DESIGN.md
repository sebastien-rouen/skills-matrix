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
  fond-second: "#EEF5FA"
  fond-tiers: "#EEF2EF"
  filet: "#DDE4DF"
  filet-fort: "#C3CDC6"
  texte: "#1F2A23"
  texte-second: "#4F5D55"
  texte-tiers: "#5F6D65"
  niveau-aucun: "#E9EEF1"
  niveau-debutant: "#F7A399"
  niveau-intermediaire: "#FDC27E"
  niveau-confirme: "#FCE38A"
  niveau-expert: "#43A866"
  ciel-haut: "#BFE1F6"
  ciel-bas: "#DCEFFA"
  alerte: "#B91C1C"
  alerte-fond: "#FEF2F2"
  attention-texte: "#8A4A06"
  attention-fond: "#FFF8E6"
  appetence: "#C2410C"
  appetence-fond: "#FFF4EA"
  appetence-filet: "#F3B98A"
  appetence-texte: "#8A3A06"
  alerte-filet: "#FECACA"
  niveau-aucun-encre: "#5F6D65"
  niveau-debutant-encre: "#B42318"
  niveau-intermediaire-encre: "#B45309"
  niveau-confirme-encre: "#8A6A00"
  niveau-expert-encre: "#1F7A45"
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
  initials:
    fontFamily: "Inter, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.625rem"
    fontWeight: 700
    lineHeight: 1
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

**Étoile du Nord : « Le balisage de randonnée, en montagne »**

Une équipe progresse comme on marche sur un sentier : on sait où l'on est, où l'on va, et qui connaît le chemin.
L'interface reprend le langage des sentiers balisés : un menu vert sapin, des titres en capitales condensées comme
sur les poteaux des carrefours, et un seul jaune, celui de la balise peinte sur les troncs, pour l'action à faire et
le repère actif. En haut de chaque page, un ciel bleu et des crêtes enneigées ; les cartes y sont posées avec un léger
relief. Les niveaux de compétence vont du rouge (débutant) au vert (expert), comme un feu.

Le site reste un outil de travail (mode « Operate ») : menu, tableaux, boutons. Le décor (ciel, crêtes, sapins au bas
du menu) reste pâle et derrière le contenu ; le caractère se joue aussi dans des détails précis : la marque à deux
traits, les en-têtes de la matrice, les actions prioritaires en lames de poteau directionnel. Rejet explicite : le
tableau de bord SaaS générique (bleu roi, dégradés décoratifs, emoji en guise d'icônes).

**Caractéristiques clés :**

- Ciel bleu pâle et crêtes en haut de page, cartes blanches en relief, structure en vert sapin, un seul accent jaune balise.
- Niveaux : rouge, orange, jaune, vert (clartés très différentes) ; le chiffre reste écrit dans chaque case.
- Une alerte se dit par ⚠ et par son texte, jamais par la seule couleur rouge.
- Angles nets (2 à 8 px), filets fins, ombre courte sous les cartes (relief), plus large pour ce qui flotte.
- Capitales condensées (Barlow Condensed) pour les titres ; Inter pour tout ce qui se lit.

## Colors

- **Sapin profond** (`#0A2A1C`) : le menu, les en-têtes de la matrice, les titres. La couleur de la forêt dense.
- **Sapin** (`#1F7049`) et ses nuances (`--color-primary-50` à `950`) : liens, sélection, graphiques, onglet actif.
- **Jaune balise** (`#F6C700`) : l'action principale (une par écran), la case active de la matrice, les lames
  d'action, la sélection de texte, le projecteur de la démo. Toujours avec un texte sapin profond (9,6:1).
  **Jamais** de texte jaune sur fond blanc.
- **Ciel** : dégradé `#BFE1F6` → `#DCEFFA` en haut de page, fond de page `#EEF5FA` ; crêtes pâles
  (`css/images/montagnes.svg`), sapins sombres au bas du menu (`css/images/crete-menu.svg`).
- **Neutres gris-vert** (`#F6F8F7` → `#121A15`) : filets, textes secondaires.
- **Rampe des niveaux, du rouge au vert** : Aucun `#E9EEF1`, Débutant `#F7A399` (rouge corail), Intermédiaire
  `#FDC27E` (orange), Confirmé `#FCE38A` (jaune), Expert `#43A866` (vert). Clartés 0,48 · 0,61 · 0,77 · 0,30 : Débutant
  et Expert ne se confondent pas pour un daltonien. Contraste chiffre / fond : 6,2 · 6,0 · 6,3 · 7,0 · 5,2. Pour écrire
  un niveau en texte sur fond blanc : l'« encre » de `SKILL_LEVELS[n].ink` (≥ 4,5:1). Mêmes valeurs dans `SKILL_LEVELS`
  (`js/utils/helpers.js`) et l'export Excel (`js/services/exporter-xlsx.js`).
- **Alertes** : rouge `#B91C1C` (texte) sur `#FEF2F2`, filet `#FECACA` (`--color-danger-*`) ; ⚠ critique `#FCA5A5`
  sur les en-têtes sombres.
- **Appétence** : orange brûlé `#C2410C` (personnes motivées, anneau d'appétence) ; pastille « a envie d'apprendre »
  en fond `#FFF4EA`, filet `#F3B98A`, texte `#8A3A06` (`--color-appetence-*`).
- **Encres des niveaux** (`--color-level-*-ink`) : la couleur d'un niveau quand elle remplit un petit signe sur fond
  blanc (les marches d'altitude : rouge `#B42318`, orange `#B45309`, ocre `#8A6A00`, vert `#1F7A45`). Le chiffre
  s'écrit à côté, jamais dessus : pas de texte sombre sur un remplissage foncé.

## Typography

- **Barlow Condensed 700, capitales, interlettrage 0,04 em** : titres de page (2 rem), titres de carte (1,125 rem),
  en-têtes de colonnes de la matrice (0,875 rem), noms de compétence dans les lames d'action, nom du site.
  Police locale (`css/fonts/`, licence SIL OFL).
- **Inter** : tout le reste (corps 1 rem, libellés 0,75 rem au minimum). Police locale, variable. Seule exception :
  les initiales dans une pastille de 20 à 24 px (0,625 rem, `--font-size-2xs`).
- Les catégories de la matrice s'écrivent en jaune balise sur sapin, comme la destination sur un poteau.

## Layout

- Menu latéral fixe de 240 px au bureau ; au téléphone (≤ 768 px), en-tête sapin de 64 px et menu en tiroir.
- Espacement sur une base de 4 px (`--space-1` à `--space-16`).
- Matrice : première colonne collante (180 px), en-têtes collants ; au téléphone, Rôle et Groupes se masquent et les
  filtres se replient dans « Filtres et affichage ».
- Grilles de cartes en `auto-fill` / `minmax(min(19rem, 100%), 1fr)` : aucun débordement à 360 px.
- **La largeur porte les blocs** (`css/layout.css`) : au bureau et sur grand écran, les blocs courts se rangent
  côte à côte plutôt qu'en longues bandes presque vides :
  - trio groupes, objectifs et seuils ;
  - deux colonnes pour Données (importer | conserver) ;
  - accueil en deux colonnes ;
  - radar à la hauteur de l'écran.

  Au téléphone, une seule colonne.
- **Tableau de bord en onglets** (`css/dashboard.css`, `js/views/dashboard-tabs.js`) : un onglet = un écran, lu par
  l'équipe ensemble, souvent projeté. Indicateurs au-dessus, puis les onglets Vue d'ensemble, Actions, Appétence,
  Ressources, Groupes, Répartition, Plans. La vue d'ensemble tient en trois blocs :
  - fragilités (bus factor, personnes clés) ;
  - quatre actions à lancer d'abord ;
  - leviers (envies d'apprendre).

  Disposition : trois colonnes dès 1 800 px, deux en dessous, une au téléphone. Chaque bloc finit par « Voir les N … → »,
  qui ouvre l'onglet voisin.
  Actions : un tableau à deux lames, Transmettre (balise pâle : qui sait → qui a envie) et Former (balise pleine :
  personne ne sait), une ligne par compétence en alerte. En grand écran, la vue d'ensemble et les indicateurs grossissent
  (`zoom`), pour une lecture de loin.

## Elevation & Depth

Relief léger : les cartes et la matrice sont posées sur la montagne, avec un filet de 1 px et une ombre courte teintée
de bleu nuit (`--shadow-sm`, `--shadow-md` au survol). Ce qui flotte (popins, menus, toasts, dock de la démo) a une
ombre plus large (`--shadow-lg`, `--shadow-xl`). Le décor est derrière tout (`z-index: -1`) et disparaît à l'impression.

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
- **Décor** : ciel et crêtes en `::before` de `.app__main` (260 px, 170 px au téléphone), montagnes plus hautes à
  droite pour laisser le titre sur le ciel.
- **Marque** : la balise à deux traits (blanc sur jaune), dessinée en SVG (`baliseMark()`), et en bloc sur l'accueil.
- **Matrice** : en-têtes sapin profond en capitales condensées ; case active en cadre sapin profond avec un liseré
  jaune balise (visible sur toutes les couleurs de niveau, jaune compris).
- **Étiquettes de rôle et de groupe** : une teinte par valeur, la même sur tous les écrans (`teamTagHues`) ; rôle en
  étiquette pleine, groupe en contour coloré, pastille de couleur devant les noms de groupe. Dix teintes hors de la
  rampe des niveaux (jamais rouge, orange, jaune ni vert).
- **Lame d'action (signature)** :
  - en-tête de groupe du tableau d'actions, découpé en flèche ;
  - « Former » (personne ne sait) = balise pleine, « Transmettre » (quelqu'un sait) = balise pâle ;
  - le mot et le compteur restent écrits ;
  - en dessous, une ligne par compétence : qui sait → qui a envie.
- **Pastille de personne** (`js/components/person-pill.js`) : initiales dans un rond, puis le prénom ; trois rôles :
  - sait déjà (fond sapin, texte blanc) ;
  - a envie d'apprendre (fond et filet d'appétence, texte brun) ;
  - simple membre (fond neutre).

  Entre qui sait et qui a envie, un sentier pointillé fléché (« peut former » pour les lecteurs d'écran). Un nom trop
  long se coupe en « … », le nom entier reste dans l'infobulle.
- **Marches d'altitude** : quatre barres qui montent, pleines jusqu'au niveau atteint, à l'encre du niveau ; la valeur
  « x/4 » à côté quand c'est une moyenne.
- **Onglet Appétence** (`css/dashboard-appetence.css`) : regroupé par personne et par cordée, jamais une carte par
  couple personne × compétence :
  - **Cordées à former** : la compétence, puis les personnes très motivées reliées par une corde qui pend (courbe
    orange d'appétence) ;
  - **Sommets visés** : une ligne par personne, ses envies en étiquettes à contour orange, la très forte envie remplie
    et marquée d'une flamme dessinée (`ICONS.flame`) ;
  - **Sentiers sans envie** : étiquettes en pointillés, comme un balisage qui s'efface ;
  - **Relève à préparer** : une ligne par personne, le niveau en étiquette de sa couleur, pointillés quand il n'y a
    plus aucune envie.
- **Détail d'un groupe** (onglet Groupes) : un clic sur la ligne déplie une carte (membres, barre empilée des niveaux
  avec sa légende chiffrée, trois points forts, compétences à risque en deux lignes nommées « Personne ne sait » et
  « Trop peu de personnes savent »). Au téléphone, la carte reste dans la partie visible du tableau qui défile.
- **Plan de progression en sentier** (onglet Plans) : la fiche de la personne (initiales, rôle, repères, niveau moyen),
  puis une borne numérotée par étape sur un trait pointillé, jaune balise si la priorité est haute. Chaque étape montre
  les quatre marches du niveau (acquises en couleur, l'objectif cerclé de balise ; noms abrégés au téléphone), la
  raison, et avec qui, sinon « formation externe ».
- **Répartition** (`css/dashboard-breakdown.css`) : une ligne par compétence, une case par personne, toutes à la même
  échelle. À gauche d'un trait sapin, celles qui ne savent pas encore (Intermédiaire contre le trait, puis Débutant,
  Aucun) ; à droite, celles qui savent (Confirmé, puis Expert). La balise du seuil (trait jaune bordé de sapin) suit la
  dernière place attendue ; les places manquantes sont en pointillés rouges, et « il en manque N » remplace le badge
  « Critique ». Catégories en colonnes, de la compétence la plus sûre à la plus fragile.
- **Personnes ressources** : un domaine par colonne, titre condensé souligné, une ligne par personne avec ses
  compétences en jaune (Confirmé) ou vert (Expert), sans rang.
- **Toasts** : fond teinté et filet complet de la couleur du sens, sans barre latérale.
- **Focus** : trait de 2 px sapin profond sur fond clair, jaune balise sur le menu sombre.
- **Onglets** (tableau de bord) :
  - libellé en capitales condensées, compteur en pastille ;
  - onglet ouvert sur fond blanc, souligné de 3 px jaune balise, compteur en balise ;
  - angles droits (un soulignement d'onglet, pas un liseré de boîte) ;
  - contrôle standard : tablist ARIA, flèches, Début et Fin ;
  - le panneau arrive par un fondu de 150 ms à partir de 40 %, coupé avec `prefers-reduced-motion`.

## Do's and Don'ts

**À faire**

- Réserver le jaune balise à une seule action par écran, à la case active et aux lames d'action.
- Garder le chiffre dans chaque case de niveau ; la couleur ne porte jamais le sens seule.
- Passer par les jetons (`css/variables.css`) ; une nouvelle couleur s'y ajoute avec son contraste mesuré.
- Écrire les titres en capitales condensées, le texte courant en Inter.

**À éviter**

- Emoji en guise d'icône (menu, titres, boutons) : une icône dessinée de `icons.js`, ou rien.
- Bleu roi, violet, dégradés décoratifs sur les composants, ombres larges sous les cartes posées, barres de couleur
  d'un seul côté d'une boîte.
- Une alerte dite par la seule couleur rouge (le rouge est aussi le niveau Débutant) : toujours ⚠ et un texte.
- Un décor plus contrasté que le contenu : les crêtes restent pâles, le texte secondaire posé dessus garde ≥ 5:1.
- Classer les personnes (podium, médailles, rangs).
