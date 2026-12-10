# Contribuer à Skills Matrix

Merci de votre intérêt ! Le projet reste volontairement simple : quelques règles suffisent à le garder lisible.

## 🧭 Principes

- **Aucune dépendance npm, aucune étape de build.** Le navigateur lit directement `index.html`, `css/` et `js/`.
  Une bibliothèque tierce se range, version figée, dans `js/vendor/`, avec sa licence dans `js/vendor/LICENCES.md`.
- **Aucun appel extérieur** (CDN, polices, mesure d'audience) : l'application doit marcher hors ligne.
- **Aucune donnée réelle** dans le dépôt : démos, migrations et captures n'utilisent que des noms inventés.

## 🛠️ Lancer en local

```bash
npm start          # PocketBase + site sur http://localhost:5500
npm run serve      # le site seul, si PocketBase tourne déjà
```

## ✍️ Conventions

| Sujet | Règle |
|---|---|
| Langue | Interface et commentaires en **français** (avec accents) ; noms de variables et de fonctions en **anglais** |
| JavaScript | Modules ES natifs, exports nommés, `const` par défaut, `async` / `await` |
| Sécurité | Texte venant de l'utilisateur : `textContent`, ou `escapeHtml()` s'il passe dans un gabarit HTML |
| CSS | Couleurs et espacements par variables (`css/variables.css`), classes BEM (`.bloc__element--variante`), aucun style écrit dans le JS |
| Taille | Un fichier dépasse rarement 800 lignes, une fonction 150 : au-delà, on découpe par responsabilité |
| Vues | `renderXxxView(container)` reçoit un élément du DOM ; les services n'y touchent jamais |
| État | Toute modification passe par `state.js` (`setState`, `updateState`) ; on s'abonne avec `on(événement, rappel)` |

## 🔄 Cache des fichiers

Les fichiers CSS et JS sont appelés avec un suffixe de version (`app.js?v=2026.12.10`), pour que les navigateurs
reprennent la nouvelle version après une mise à jour. Si vous modifiez un fichier, mettez à jour ce suffixe
partout où il apparaît (même valeur dans `index.html` et dans les `import`).

## 🗄️ Base de données

Le schéma vit dans `bdd/pb_migrations/` : PocketBase applique au démarrage les migrations qu'il n'a pas encore vues.
Pour une évolution, ajoutez une **nouvelle** migration datée plutôt que d'en modifier une ancienne (une base déjà
créée ne rejoue jamais une migration appliquée).

## ✅ Avant de proposer une modification

1. Ouvrez chaque vue sur ordinateur et à 390 px de large (outils de développement du navigateur) : rien ne déborde,
   la console reste vide.
2. Rejouez le parcours touché : import, export, lien de partage, mode équipe selon le cas.
3. Décrivez dans la demande de fusion ce qui change pour l'utilisateur, captures à l'appui si c'est visible.
