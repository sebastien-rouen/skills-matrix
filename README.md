# Skills Matrix

> **Qui sait quoi dans votre équipe ?** Une matrice de compétences à remplir ensemble, qui montre ce qui repose sur une
> seule personne et dit qui former, avec qui.
> Libre (MIT), auto-hébergée, en français, sans compte et sans aucune dépendance npm.

![La matrice de compétences : une ligne par personne, une colonne par compétence, du rouge (débutant) au vert (expert)](screenshots/matrice.jpg)

---

## En trois gestes

1. **Créez l'équipe** : collez la liste des prénoms (« Alice, Bruno, Chloé » ou un nom par ligne), choisissez un pack
   de compétences. Ou collez directement votre tableur Excel / Google Sheets.
2. **Invitez l'équipe** : le bouton jaune « Inviter l'équipe » copie un lien. Chacun remplit **sa** fiche, sans
   compte, même au téléphone : son niveau (0 à 4) et son envie d'apprendre (l'appétence, 0 à 3).
3. **Lisez le tableau de bord ensemble** : les compétences tenues par une seule personne (le « bus factor »), les
   actions prioritaires, et les personnes ressources vers qui se tourner.

> 🎬 **Pas encore d'équipe ?** La **démo guidée** (2 minutes) vous fait visiter l'outil sur une équipe fictive, en
> éclairant les vrais boutons : bouton « Voir la démo guidée » de l'accueil, ou l'adresse `http://localhost:5500/?demo`.
> Rien n'est enregistré pendant la démo.

![La démo guidée : Camille, manager fictive, présente le tableau de bord, avec le « pourquoi » et le « comment faire »](screenshots/demo.jpg)

### Ce qui le distingue d'un tableur

- **Le niveau ET l'envie** : on voit ce que chacun sait, et ce qu'il veut apprendre.
- **Il dit quoi faire** : chaque compétence fragile vient avec une action (qui peut transmettre, qui est motivé).
- **Il ne classe personne** : pas de podium ni de note ; on cherche qui peut aider, pas qui est le meilleur.
- **Tout reste chez vous** : navigateur ou base locale, aucun appel extérieur, utilisable hors ligne.
- **Lisible par tous** : du rouge (débutant) au vert (expert) en passant par l'orange et le jaune, des clartés très différentes et le chiffre écrit dans chaque case (daltoniens compris).

---

## 🚀 Démarrage

Il faut seulement [Node.js](https://nodejs.org/) 20.12 ou plus récent (version LTS conseillée).

```bash
git clone https://github.com/sebastien-rouen/skills-matrix.git
cd skills-matrix
npm start
```

Puis ouvrez **http://localhost:5500**.

Au premier lancement, `npm start` télécharge [PocketBase](https://pocketbase.io/) (la base de données, un seul
fichier) dans `bdd/`, crée la base avec trois équipes d'exemple fictives, puis démarre le site. Cela marche sous
Windows, macOS et Linux, sans rien installer d'autre. `Ctrl+C` arrête tout.

Pour administrer la base (`http://localhost:5500/pb/_/`), créez votre compte :

```bash
npm run superuser -- vous@exemple.fr un-mot-de-passe-solide
```

### ⚙️ Réglages

Tout est facultatif : copiez `.env.example` en `.env` pour changer un port ou l'adresse d'écoute.

| Variable | Par défaut | Rôle |
|---|---|---|
| `PORT` | `5500` | Port du site |
| `HOST` | `0.0.0.0` | `127.0.0.1` pour n'ouvrir le site qu'à cette machine |
| `PB_PORT` | `8140` | Port de PocketBase (écoute en local seulement, relayé sur `/pb`) |
| `PB_VERSION` | `0.36.6` | Version de PocketBase téléchargée |

### 🪶 Sans base de données

L'application marche aussi comme un simple site statique : les données restent alors dans le navigateur
(`localStorage`). Il suffit d'un serveur HTTP à la racine, par exemple `npx serve .` ou `python -m http.server 5500`.

| | `npm start` | Site statique |
|---|:---:|:---:|
| Matrice, tableau de bord, radar, import, exports | ✅ | ✅ |
| Démos en un clic | ✅ | ✅ |
| Sauvegarde automatique dans le navigateur | ✅ | ✅ |
| Modèles d'équipe enregistrés en base | ✅ | ❌ (navigateur) |
| Liens de partage, mode équipe en temps réel | ✅ | ❌ |

> **Pourquoi un serveur, même pour le mode statique ?** L'application utilise les modules JavaScript natifs
> (`import` / `export`), que les navigateurs refusent d'ouvrir depuis un fichier local (`file://`).

---

## ✨ Les écrans

| Écran | Ce qu'on y fait |
|---|---|
| **Matrice** | Remplir et lire : un clic sur une case (ou un chiffre au clavier), tri, filtres, vue transposée, mode compact |
| **Tableau de bord** | Bus factor, actions prioritaires, appétences, personnes ressources, comparaison de groupes, plans de progression |
| **Profil Radar** | Le profil d'une personne, jusqu'à cinq profils superposés, la moyenne de l'équipe |
| **Données** | Importer (collage, CSV), exporter (CSV, JSON, Markdown, Excel), sauvegarder, modèles d'équipe, démos |
| **Paramètres** | Catégories, membres, groupes, objectifs par compétence, seuils d'alerte |

Et partout : les filtres gardés dans l'adresse (`#matrix?cat=Frontend&search=react` se partage tel quel), les
épingles, la palette de commandes (`Ctrl+K`), le **mode équipe** en temps réel (`?equipe=CODE`).

### 🖼️ Aperçu

| Tableau de bord : les actions prioritaires | Profil Radar |
|---|---|
| ![Tableau de bord : chaque compétence à risque en lame de poteau jaune, avec qui peut transmettre et qui est motivé](screenshots/dashboard.jpg) | ![Profil radar d'une personne et ses compétences](screenshots/radar.jpg) |

---

## 📋 Format d'import

La première ligne porte les en-têtes. Séparateur au choix : tabulation (copier-coller depuis un tableur),
point-virgule ou virgule, détecté tout seul.

| Colonne | Contenu | Obligatoire |
|---|---|:---:|
| 1 | Nom | ✅ |
| 2 | Rôle | ✅ |
| 3 | Centres d'intérêt (texte libre : « IA, Cloud ») | ❌ |
| 4 | Groupes (missions, tribus…) | ❌ |
| 5 et suivantes | Une compétence par colonne | ✅ (au moins une) |

```
Nom;Rôle;Centres d'intérêt;Groupes;JavaScript;React;Python
Jeanne Exemple;Développeuse;IA, Cloud;Mission X, Tribu Data;4/3;3/2;1/1
Marc Modèle;Tech Lead;Architecture;Mission Y;3/2;4/3;2/0
```

Chaque cellule de compétence s'écrit **`niveau/appétence`** : `3/2` = Confirmé, appétence moyenne.

| Niveau | | Appétence | |
|:---:|---|:---:|---|
| 0 | Aucun | 0 | Aucune |
| 1 | Débutant | 1 | Faible |
| 2 | Intermédiaire | 2 | Moyenne |
| 3 | Confirmé | 3 | Forte |
| 4 | Expert | | |

---

## 🏛️ Organisation du code

```
skills-matrix/
├── index.html              Point d'entrée unique (navigation par #vue)
├── css/                    Styles (jetons dans variables.css) + fonts/ (Inter, Barlow Condensed, en local)
├── js/
│   ├── app.js              Démarrage, navigation, modes partage et équipe
│   ├── state.js            Magasin central (abonnement / publication)
│   ├── models/data.js      Modèle de données, validation, statistiques
│   ├── services/           Stockage, import, exports, PocketBase, partage, démos (sans accès au DOM)
│   ├── views/              Une vue par écran : renderXxxView(container)
│   ├── components/         Barre latérale, démo guidée, invitation, icônes, modales, notifications
│   ├── utils/helpers.js    Fonctions utilitaires pures
│   └── vendor/             Chart.js, SDK PocketBase, xlsx-js-style (versions figées, voir LICENCES.md)
└── bdd/
    ├── start.mjs           Lanceur : télécharge et démarre PocketBase, puis le serveur
    ├── server.js           Serveur web sans dépendance : fichiers publics, relais /pb, API
    ├── api.js              Routes /api (liens de partage, écritures réservées au serveur)
    └── pb_migrations/      Schéma de la base et équipes d'exemple (fictives)
```

Aucune bibliothèque n'est chargée depuis Internet : l'application marche hors ligne. Pour contribuer, voir
[CONTRIBUTING.md](CONTRIBUTING.md) ; pour l'interface (couleurs, typographie, composants), [DESIGN.md](DESIGN.md) ; pour
le produit (à qui il sert, ses principes), [PRODUCT.md](PRODUCT.md).

---

## ❓ Questions fréquentes

**Mes données sont-elles envoyées quelque part ?**
Non. Tout reste sur votre machine : dans votre navigateur, et dans `bdd/pb_data/` avec `npm start`. Aucun appel
extérieur, même pas pour la police de caractères.

**Le site peut-il être ouvert depuis Internet ?**
Le serveur fourni n'a pas de comptes : les routes du propriétaire (créer ou supprimer un lien de partage, modifier un
modèle) sont ouvertes à quiconque atteint le port. Gardez-le sur votre réseau, ou placez-le derrière un proxy qui
n'ouvre à Internet que les routes des invités (`/api/share/<jeton>`).

**Comment sauvegarder ?**
Données → Exporter et sauvegarder → JSON : une sauvegarde complète, réimportable. Avec `npm start`, copiez aussi `bdd/pb_data/`.

**Comment repartir de zéro ?**
Données → Exporter et sauvegarder : « Effacer toutes les données ». Pour la base : arrêtez le site et supprimez `bdd/pb_data/`.

**Et sur téléphone ?**
Oui : la fiche de l'invité est pensée pour le téléphone ; la matrice défile horizontalement, les filtres se replient.

---

## 📄 Licence

[MIT](LICENSE). Bibliothèques incluses : Chart.js (MIT), SDK PocketBase (MIT), xlsx-js-style (Apache 2.0),
polices Inter et Barlow Condensed (SIL OFL 1.1) — détails dans [js/vendor/LICENCES.md](js/vendor/LICENCES.md).
