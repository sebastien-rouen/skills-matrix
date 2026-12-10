# 📊 Skills Matrix

> La matrice de compétences de votre équipe, en un coup d'œil.
> Repérez les compétences portées par une seule personne, comparez les profils, priorisez les formations.
> Sans framework, sans étape de build, sans aucune dépendance npm.

![Matrice de compétences](screenshots/matrice.jpg)

---

## 💡 Pourquoi ?

Chaque équipe a un tableur de compétences qui dort dans un Drive. Skills Matrix en fait un outil vivant :

- 📋 **Collez votre tableur** depuis Excel ou Google Sheets : c'est importé ;
- 🔍 **Voyez en deux secondes** qui maîtrise quoi, grâce à la carte de chaleur ;
- 🚨 **Repérez les risques** : une compétence critique tenue par une seule personne (le « bus factor ») ;
- 🎯 **Comparez les profils** sur des radars superposés ;
- 🔗 **Faites remplir chacun sa fiche** par un lien de partage, sans compte.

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

## ✨ Fonctionnalités

| Vue | Ce qu'on y fait |
|---|---|
| 🗂️ **Matrice** | Carte de chaleur membres × compétences, saisie directe (niveau et appétence), commentaires, tri sur plusieurs colonnes, vue transposée, mode compact |
| 📈 **Tableau de bord** | Indicateurs de couverture, alertes « bus factor », appétences, comparaison entre groupes, priorités de formation, mentorat |
| 🕸️ **Radar** | Profil d'un membre, comparaison jusqu'à cinq profils, moyenne de l'équipe en surimpression |
| 📥 **Données** | Collage depuis un tableur, fichier CSV, démos, modèles d'équipe |
| ⚙️ **Paramètres** | Seuils de criticité, objectifs par compétence, catégories et groupes, affectation en masse, exports |

Et partout :

- 🔎 filtres (recherche, catégorie, rôle, groupe, niveau, criticité), gardés dans l'adresse :
  `#matrix?cat=Frontend&search=react` se partage tel quel ;
- 📌 épingles : les compétences et les membres à surveiller, en haut du tableau de bord ;
- ⌨️ palette de commandes (`Ctrl+K` / `Cmd+K`) ;
- 📤 exports CSV, JSON (sauvegarde complète, réimportable), Markdown et Excel mis en forme ;
- 🔗 **liens de partage** : chacun choisit son nom et remplit sa propre fiche, sans compte ;
- 👥 **mode équipe** (`?equipe=CODE`) : l'équipe lue dans PocketBase, mise à jour en temps réel.

### 🖼️ Aperçu

| Tableau de bord | Radar |
|---|---|
| ![Tableau de bord](screenshots/dashboard.jpg) | ![Radar](screenshots/radar.jpg) |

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
├── css/                    Styles (variables, base, composants, matrice, graphiques) + fonts/ (Inter, en local)
├── js/
│   ├── app.js              Démarrage, navigation, modes partage et équipe
│   ├── state.js            Magasin central (abonnement / publication)
│   ├── models/data.js      Modèle de données, validation, statistiques
│   ├── services/           Stockage, import, exports, PocketBase, partage, démos (sans accès au DOM)
│   ├── views/              Une vue par écran : renderXxxView(container)
│   ├── components/         Barre latérale, filtres, modales, notifications, palette de commandes
│   ├── utils/helpers.js    Fonctions utilitaires pures
│   └── vendor/             Chart.js, SDK PocketBase, xlsx-js-style (versions figées, voir LICENCES.md)
└── bdd/
    ├── start.mjs           Lanceur : télécharge et démarre PocketBase, puis le serveur
    ├── server.js           Serveur web sans dépendance : fichiers publics, relais /pb, API
    ├── api.js              Routes /api (liens de partage, écritures réservées au serveur)
    └── pb_migrations/      Schéma de la base et équipes d'exemple (fictives)
```

Aucune bibliothèque n'est chargée depuis Internet : l'application marche hors ligne. Pour contribuer, voir
[CONTRIBUTING.md](CONTRIBUTING.md).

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
Paramètres → Exporter → JSON : une sauvegarde complète, réimportable. Avec `npm start`, copiez aussi `bdd/pb_data/`.

**Comment repartir de zéro ?**
Paramètres, tout en bas : « Réinitialiser les données ». Pour la base : arrêtez le site et supprimez `bdd/pb_data/`.

**Et sur téléphone ?**
L'interface s'adapte ; la matrice défile horizontalement.

---

## 📄 Licence

[MIT](LICENSE). Bibliothèques incluses : Chart.js (MIT), SDK PocketBase (MIT), xlsx-js-style (Apache 2.0),
police Inter (SIL OFL 1.1) — détails dans [js/vendor/LICENCES.md](js/vendor/LICENCES.md).
