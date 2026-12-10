# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**L'équipe elle-même, d'abord.** Une équipe de 5 à 20 personnes (développement, produit, ops, coaching) qui
s'organise à plat : chacun renseigne sa propre fiche (niveau et appétence par compétence), puis l'équipe lit ensemble
la matrice pour savoir qui sait quoi, où elle est fragile, et qui peut apprendre de qui.

Autour d'elle, sans être les utilisateurs principaux : la personne qui crée la matrice et envoie le lien (souvent
un membre de l'équipe, parfois un manager, un coach agile ou un tech lead), et l'invité qui ne fait que remplir sa
fiche depuis un lien, sans compte, souvent au téléphone.

## Product Purpose

Rendre visibles les savoir-faire d'une équipe, qui dorment dans les têtes ou dans un tableur oublié : la matrice
membres × compétences, les compétences tenues par une seule personne (le « bus factor »), les envies d'apprendre, et
ce qu'il faut faire (former, mettre en binôme). Succès : l'équipe sait vers qui se tourner, voit ses risques avant
une absence, et choisit ses apprentissages d'après les envies réelles.

## Positioning

Ce qu'un tableur ou un outil RH ne peut pas dire honnêtement :

- **Open source et auto-hébergé** : tout reste chez soi (navigateur, ou PocketBase local), aucun compte, aucun appel
  extérieur, utilisable hors ligne.
- **Niveau ET appétence** : ce que l'on sait, et ce que l'on veut apprendre.
- **Il montre les risques et dit quoi faire** : compétences critiques, bus factor, actions prioritaires, personnes
  ressources.
- **Il ne classe jamais les personnes** : pas de podium, pas de rang ; on cherche qui peut aider, pas qui est le
  meilleur (décision du 2026-12-10).

## Operating Context

- Remplissage individuel par lien de partage (« Ma fiche »), sans compte, au téléphone ou au bureau.
- Lecture collective : rétrospective, point d'équipe, atelier ; la matrice est souvent projetée ou partagée à l'écran.
- Import depuis un tableur (copier-coller Excel / Google Sheets, CSV), exports CSV, JSON, Markdown, Excel.
- Mode équipe en temps réel (PocketBase), démo guidée sur une équipe fictive.

## Capabilities and Constraints

- Vues : Matrice (carte de chaleur, saisie directe, tri, vue transposée, mode compact), Tableau de bord
  (indicateurs, bus factor, actions, personnes ressources, comparaison de groupes, plans de développement), Radar
  (profils comparés), Données (import, export, sauvegarde, modèles d'équipe, démos), Paramètres (catégories, membres,
  groupes, objectifs, seuils), Ma fiche (invité).
- Vocabulaire fixé : Niveau (0 Aucun, 1 Débutant, 2 Intermédiaire, 3 Confirmé, 4 Expert), Appétence (0 à 3),
  Compétence critique, Bus factor (dit d'abord en mots simples), Modèle d'équipe, Rôle, Groupes, Personnes ressources.
- Technique : HTML / CSS / JS vanilla en modules ES, aucune étape de build, **aucune dépendance npm, aucun CDN**
  (bibliothèques figées dans `js/vendor/`, polices Inter et Barlow Condensed en local) ; serveur Node sans dépendance + PocketBase.
- Interface **en français**.
- **Thème clair par défaut, thème sombre proposé en option** (bascule).
- **Niveaux : du rouge au vert** (Débutant rouge, Intermédiaire orange, Confirmé jaune, Expert vert ; Aucun gris), comme
  un feu de signalisation, avec des clartés très différentes et le chiffre gardé dans chaque case ; les alertes se
  distinguent par le ⚠ et leur texte, pas par la seule couleur.

## Brand Commitments

- Nom : **Skills Matrix**. Dépôt public `sebastien-rouen/skills-matrix`, licence MIT, auteur Sébastien Rouen.
- Ton : tutoiement absent de l'interface (vouvoiement ou impersonnel), phrases courtes, mots simples avant le jargon.
- Personnages « boules » du kit commun BastaVerse dans la démo guidée (Camille, manager fictive).

## Evidence on Hand

- Démos et équipes d'exemple **fictives** (`js/services/demos.js`, `bdd/pb_migrations/`) ; aucune donnée réelle dans
  le dépôt.
- Captures du README dans `screenshots/` (fictives).
- Aucun témoignage, client, chiffre d'usage ni étude : ne pas en inventer.

## Product Principles

1. **L'équipe d'abord** : l'outil sert à s'organiser ensemble, pas à évaluer des personnes.
2. **Jamais de classement** : montrer qui peut aider, pas qui est le meilleur.
3. **Chez soi** : aucune donnée ne sort, aucun compte, aucune dépendance distante.
4. **Dire quoi faire** : chaque risque montré vient avec une action possible.
5. **Peu d'écrans, peu de clics** : un parcours clé tient en trois clics au plus.

## Accessibility & Inclusion

- WCAG 2.1 AA : contrastes ≥ 4,5:1 pour le texte, focus visible, navigation clavier complète de la matrice (focus
  itinérant, cellules nommées), `prefers-reduced-motion` respecté.
- Jamais la couleur seule : chiffres dans les cases, quatre couleurs de clartés très différentes (rouge 0,48 · orange 0,61 · jaune 0,77 · vert 0,30).
- Textes de 12 px au minimum ; cibles de 44 px au téléphone.
