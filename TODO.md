# TODO – Kraphoot

Suite de la revue de code. Les points 1 à 5 (P0) sont faits ; il reste ce qui suit.

## Fait (pour mémoire)

- [x] 1. Plantages socket : wrapper `on()` avec try/catch, handlers `uncaughtException` / `unhandledRejection`, validation des payloads
- [x] 2. Authentification et propriété : `auth.js`, cookie signé `kpt_session`, `io.use`, contrôle auteur ou admin (`getManagedQuiz`)
- [x] 3. Secrets : `config.js` sans mot de passe, `.env` / variables d'environnement, `.gitignore`
- [x] 4. Hash côté client supprimé : hachage côté serveur uniquement
- [x] 5. Routes dangereuses : `/inituser` remplacé par `scripts/create-admin.js`, `/truncate` et `/initlog` en POST réservés à l'admin

## À faire côté déploiement (avant la mise en prod)

- [x] Mise à jour de `better-sqlite3` (7.6.2 → 11.10.0, dernière version compatible Node 18) : `npm install` fait sur le poste de dev (Windows, Node 24) ; `bcrypt` 5.1.1, `better-sqlite3` 11.10.0 et `sharp` 0.33.5 se chargent, `npm run lint` et `npm test` (68 tests) passent avec les vrais modules natifs. Base sauvegardée dans `../kraphoot-backup`. Reste à refaire `npm install` (sans copier `node_modules`) sur le serveur Linux, puis les tests manuels ci-dessous.
- [ ] Sur le serveur Linux : vérifier la glibc (`ldd --version`) et que le binaire précompilé de `better-sqlite3` se charge
- [ ] Moyen terme : Node 18 n'est plus maintenu, passer le serveur à Node 20 ou 22, puis monter `better-sqlite3` et `sharp`
- [ ] Définir `KRAPHOOT_SESSION_SECRET` (et au besoin `KRAPHOOT_LOG_PATH`) en variable d'environnement ou dans `.env`
- [ ] Créer ou réinitialiser le compte admin : `KRAPHOOT_PASSWORD=... node scripts/create-admin.js`
- [ ] Changer les anciens secrets : mot de passe MySQL, `admpwd` (`kahoot`) et identifiants de `phplite.txt`. Ils restent dans l'historique et dans ce fichier.
- [ ] Test manuel sur le vrai environnement (les 95 vérifications automatiques ont tourné avec des stubs pour `bcrypt`, `better-sqlite3` et `sharp`) :
  - [ ] connexion
  - [ ] lancer une partie (hôte et joueurs)
  - [ ] créer et modifier un quiz
  - [ ] page d'administration des utilisateurs
  - [ ] boutons truncate et initlog

## P1 – Sécurité restante (points 6 et 7 de la revue)

- [x] 6. `POST /uploadFileAction` sécurisé : nom client jamais utilisé, `quizId` / `questionId` limités à des entiers, quiz géré par l'utilisateur (auteur ou admin) et question appartenant au quiz, 5 Mo max, fichiers temporaires dans `tmp/uploads` (hors `public/`) et supprimés dans tous les cas. Les imports CSV (`/games`, `/questions`) suppriment aussi leur fichier temporaire.
- [x] 7. XSS par `innerHTML` : les données venant d'un utilisateur (pseudos, questions, réponses, noms et descriptions de quiz, PIN) passent par `textContent`. Les `innerHTML` restants contiennent seulement du texte fixe ou des nombres calculés. Voir le test manuel ci-dessous.
- [x] Routes `/api/update*` : `requireFetchHeader` ajouté côté serveur, et `X-Requested-With: fetch` envoyé par `public/js/adminPage.js`

## P2 – Robustesse du jeu

- [x] Minuteur et score côté serveur : le temps de réponse est mesuré par le serveur (`game.questionStart`), le `timer` envoyé par le client est ignoré. Une réponse n'est comptée qu'une fois par question, entre 1 et 4, et au plus `temps + 2 s` après l'envoi de la question (`ANSWER_GRACE_SECONDS`)
- [x] PIN d'une partie : tiré avec `crypto.randomInt` et unique parmi les parties en cours (`newGamePin()`)
- [x] Session : durée réglable (`KRAPHOOT_SESSION_HOURS`, 12 par défaut), cookie renouvelé à chaque page protégée. Si la session expire pendant la création ou la modification d'un quiz, le serveur envoie `sessionExpired` et la page se recharge après un message
- [x] Port : `PORT` (variable d'environnement) ou 3000 par défaut, via `config.kahootServerPort`

## P3 – Dette technique

- [x] Découper `app.js` (1624 → 77 lignes) : routes dans `server/routes/`, handlers socket dans `server/sockets/`, outils partagés dans `server/*.js`. Comportement inchangé : mêmes 35 routes et 19 événements socket (vérifié par comparaison avant/après avec des stubs). Reste à tester à la main sur le vrai environnement (voir plus haut)
- [x] Réduire le code répété de `kptdb.js` (541 → 351 lignes) : trois helpers internes `query()`, `runWrite()` et `insertRows()`. API publique et résultats inchangés : les 35 appels d'un scénario (cas d'erreur compris) donnent les mêmes résultats avant/après sur une base temporaire. `dbUpdateQuestion` et `dbInsertGameQuestions` sont gardés tels quels (logique particulière)
- [x] Retirer de `package.json` les dépendances inutilisées : `config`, `body-parser`, `express-basic-auth`, `moment`, `json2csv`, `base-64` (`package-lock.json` mis à jour ; le `node_modules` local n'a pas été modifié, un `npm install` les retirera)
- [x] Supprimer `private/quiz-creator.html` (copie compilée obsolète du pug) et `server_ori.js`
- [x] Tests et linter : `npm test` (`node --test`, 68 tests dans `test/`, base SQLite temporaire via `KRAPHOOT_DB_PATH`) et `npm run lint` (ESLint 9, 0 avertissement). Les tests couvrent l'authentification, le CSRF, l'API admin, les contrôles d'upload, les exports, la propriété des quiz par socket et une partie complète (hôte, joueur, score, fin, annulation). Pas de formatteur (Prettier) : il réécrirait tout le code. Reste à tester à la main : l'envoi réussi d'une image (écrit dans `public/pictures`), l'import CSV, et le navigateur
- [x] Uniformiser les fins de ligne : `.gitattributes` (LF par défaut, CRLF pour `kptdb.js`, `admin/*.html`, `.gitignore`) et `.editorconfig`. Après le premier commit, `git add --renormalize .` si besoin
- [ ] À plus long terme : migrer socket.io 2.5 vers 4.x (impacte tous les clients dans `public/js/`)
