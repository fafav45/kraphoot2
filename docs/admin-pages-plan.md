# Plan : page de connexion, « Mes quiz » et « Administration »

## Vue d'ensemble

**Objectif** : remplacer les deux pages de liens actuelles (`admin/index.html` et `private/index.html`) par de vraies pages, au look des autres pages du jeu (fond animé de `background.css`, titres `.title`, liens `.link`, boutons `.btn`, tableaux simples, textes en français), et ajouter une vraie page de connexion pour pouvoir se déconnecter puis se reconnecter avec un autre compte.

| Page | URL | Qui | Contenu |
|---|---|---|---|
| **Connexion** | `/login` | Tout le monde | Formulaire pseudo et mot de passe ; message d'erreur ; retour vers la page demandée après connexion |
| **Mes quiz** | `/kptadmin` | Tout compte actif (admin compris) | Nom du compte, « Se déconnecter » ; ses quiz actifs avec lancer, modifier, supprimer ; ajouter un quiz ; ses exports et imports ; envoi d'images ; lien « Administration » pour `admin` seulement |
| **Administration** | `/admin` | Compte `admin` uniquement | Comptes ; quiz de chaque compte (lecture, réactivation) ; logs affichés dans la page ; imports et exports globaux ; vidange des tables |

**Décisions confirmées avec l'utilisateur**
- Un créateur de quiz gère uniquement ses propres quiz (modifier, ajouter, supprimer). L'admin gère les comptes.
- **Suppression = suppression logique** : le quiz passe en `active=0`, disparaît des listes de son auteur, reste en base avec ses questions et ses scores. L'admin peut le réactiver.
- Le renommage d'un compte transfère aussi ses quiz (aujourd'hui `kahootgames.username` n'est pas mis à jour, donc les quiz sont perdus).
- La vidange complète des tables reste disponible dans l'interface admin, avec confirmation.
- **Création de compte inchangée** : on garde le formulaire `/user/create` et `POST /userCreateAction`.
- **La page « Mes quiz » remplace `/create`** : l'accueil et les anciens liens pointent vers `/kptadmin`.
- **Exports et imports limités au compte connecté** (quiz, questions, scores) : un compte ne lit et n'écrit que les données de ses propres quiz. **Seul l'admin garde la vue globale** (tous les comptes), y compris pour importer des questions dans n'importe quel quiz.
  - Les URL globales (`/games/export`, `/questions/export`, `/scores/export`) ne renvoient pas d'erreur à un compte non admin : elles lui renvoient ses propres données, comme `/games/export/me` et `/scores/export/me`.
  - L'import de questions (`POST /questions`) refuse tout fichier contenant une ligne dont le `quizz_id` n'est pas un quiz du compte connecté. Le fichier est refusé en entier (rien n'est inséré).
  - L'import de quiz (`POST /games`) rattache déjà les quiz importés au compte connecté ; ce comportement est conservé et couvert par un test.
- **Nom du compte** : fourni par une route `GET /whoami`.
- **Déconnexion et reconnexion** : vraie page `/login` avec formulaire. Le serveur pose le cookie de session ; les pages protégées acceptent ce cookie ; un navigateur non connecté est redirigé vers `/login` ; `/logout` supprime le cookie et ramène à `/login`. HTTP Basic reste accepté pour les scripts et les tests existants.

**Hors périmètre** (non demandé) : suppression définitive d'un compte ou d'un quiz, transfert de quiz d'un compte à un autre, édition des quiz d'un autre compte depuis la page admin, limitation du nombre d'essais de connexion, modification du moteur de jeu.

## Contraintes du projet à respecter

- `dbo.*` : fonctions de rappel (callback) synchrones, avec les helpers `query()`, `runWrite()` et `insertRows()` de `server/kptdb.js`. Ne pas rendre la base asynchrone : `server/auth.js` en dépend.
- Tout handler Socket.io passe par `on(event, handler)` et `ack(callback, value)` de `server/sockets/index.js`, avec validation du type des données et contrôle de propriété.
- Routes POST sensibles : même origine (déjà vérifiée dans `app.js`) plus `requireFetchHeader` (`X-Requested-With: fetch`) côté serveur, et envoi de cet en-tête côté `public/js/*.js`.
- Texte saisi par l'utilisateur (noms de compte, noms de quiz, descriptions) : toujours via `textContent` ou `createTextNode`, jamais `innerHTML`.
- Ne jamais journaliser de mot de passe, de hash ni d'en-tête `Authorization`.
- Fins de ligne : `server/kptdb.js`, `admin/*.html` et `.gitignore` sont en CRLF, tout le reste est en LF. Relire ces fichiers CRLF après chaque modification.
- Interface en français là où le code environnant l'est.
- Avant de terminer chaque sous-tâche : `npm run lint` et `npm test` doivent passer ; un test est ajouté pour toute nouvelle logique. Le dossier `public/` n'est pas couvert par ESLint, donc valider chaque JS client avec `node --check`.
- Ne jamais modifier ni supprimer `db/kraphoot.db*`, ni lire ou recopier `phplite.txt`.
- Aucune donnée de compte réelle dans le plan, les tests ou les logs.

## Ordre et dépendances

1. Connexion par formulaire (aucune dépendance) : les pages 6 et 7 en ont besoin.
2. Base de données et règles d'accès (aucune dépendance) : prérequis des sous-tâches 3, 4 et 5.
3. Événements Socket.io de « Mes quiz » (dépend de 2).
4. Routes HTTP d'administration (dépend de 2).
5. Exports et imports limités au compte connecté (dépend de 2).
6. Page « Mes quiz » (dépend de 1, 3, 5).
7. Page « Administration » (dépend de 1, 4, 5).
8. Navigation, documentation et vérification finale (dépend de tout).

---

## Sous-tâche 1 : Connexion par formulaire (`/login`, `/logout`, `/whoami`)

**Intent** : permettre de se déconnecter et de se reconnecter, avec le même compte ou un autre, sur tous les navigateurs. Aujourd'hui l'authentification est en HTTP Basic : le navigateur mémorise les identifiants et ne les oublie pas de façon fiable, donc `/logout` ne suffit pas.

**Expected Outcomes**
- `GET /login` affiche un formulaire (pseudo, mot de passe), au look des autres pages, accessible sans connexion.
- `POST /login` vérifie les identifiants (bcrypt), pose le cookie de session `kpt_session` et redirige vers la page demandée (ou `/kptadmin` par défaut). En cas d'échec : retour sur `/login` avec un message fixe (« Identifiants invalides, ou compte désactivé »), sans indiquer si le compte existe.
- Les routes protégées acceptent soit l'en-tête Basic (scripts, tests existants), soit le cookie de session valide.
- Un navigateur qui demande une page HTML sans être connecté est redirigé vers `/login` (avec la page demandée en paramètre). Une requête sans en-tête `Accept: text/html` (scripts, `fetch`, tests) reçoit toujours le 401 actuel avec `WWW-Authenticate: Basic`, donc les tests actuels restent valables.
- Un compte connecté mais non admin qui ouvre `/admin` reçoit une page 403 claire (avec un lien vers « Mes quiz » et vers la connexion), pas une boucle vers `/login`.
- `GET /logout` supprime le cookie puis redirige vers `/login` pour un navigateur (il garde le 401 pour les autres clients).
- `GET /whoami` (compte connecté requis) renvoie `{user}` en JSON, sans jamais rediriger.
- Le paramètre de page demandée n'accepte que des chemins internes (commençant par un seul `/`), pour éviter une redirection vers un site extérieur.
- Les sockets continuent de s'authentifier avec le même cookie, sans changement ; un `sessionExpired` recharge la page, qui redirige alors vers `/login`.

**Todo List**
1. Dans `server/auth.js`, séparer la vérification des identifiants (pseudo et mot de passe) de la lecture de l'en-tête Basic, pour que `POST /login` et le middleware utilisent la même fonction.
2. Faire accepter le cookie par `requireAuth` : en-tête Basic valide, sinon cookie valide (`getSessionUser`), sinon refus. Garder le rafraîchissement du cookie à chaque page protégée.
3. Remplacer le refus actuel par la logique « redirection pour une navigation de navigateur, 401 sinon » ; ajouter le cas 403 pour un compte non admin devant `adminOnly`.
4. Ajouter `GET /login`, `POST /login`, la nouvelle version de `/logout` et `/out`, et `GET /whoami` dans `server/routes/pages.js` ; ajouter la page `public/login.html` (ou équivalent) avec son style, sans texte de l'utilisateur inséré dans le HTML.
5. Valider le paramètre de redirection (chemin interne uniquement).
6. Tests dans `test/app.test.js` : connexion réussie et échec, cookie accepté sur une page protégée sans en-tête Basic, redirection d'un navigateur (`Accept: text/html`) et 401 sans `Accept`, 403 d'un non-admin sur `/admin`, déconnexion qui supprime le cookie, redirection ouverte refusée, `/whoami` pour deux comptes différents. Les tests existants (l. 101-149) doivent continuer de passer.

**Relevant Context**
- `server/auth.js` : `verifyCredentials`, `getSessionUser`, `setSessionCookie`, `clearSessionCookie`, `requireAuth`, `sendUnauthorized`.
- `server/routes/pages.js` : `/logout` et `/out` (l. 73-80).
- `server/sockets/index.js` : `io.use` (lit le cookie).
- `app.js` : contrôle de même origine sur les requêtes non GET.
- `test/app.test.js` : helpers `request`, `basic`, `login` (l. 18-43) ; la fonction `login()` s'authentifie en Basic sur `/kptadmin` et lit le cookie posé.
- Style : `public/css/background.css`, `host.css`, `common.css` ; classes `.form-field`, `.kField`, `.btn` ; exemple de formulaire : `private/user_create.html`.

**Risques à connaître**
- Sans `KRAPHOOT_SESSION_SECRET` dans l'environnement ou le `.env`, le secret est aléatoire à chaque démarrage : toutes les sessions sont perdues au redémarrage et les utilisateurs doivent se reconnecter. Avant, le navigateur renvoyait tout seul les identifiants Basic. Définir ce secret en production.
- Un navigateur qui a déjà mémorisé des identifiants Basic (ancienne connexion en cours) peut continuer de s'authentifier avec eux après une déconnexion, jusqu'à la fermeture du navigateur.
- Aucune limite d'essais de connexion n'existe aujourd'hui (HTTP Basic non plus) ; elle reste hors périmètre.

**Réalisé** : `server/auth.js` (`checkPassword`, `authenticate`, `wantsHtml`, `setSessionCookie` exportés ; navigateur sans session redirigé en 303 vers `/login?next=`, 403 pour un non-admin sur une page admin, 401 + `WWW-Authenticate` pour les autres clients), `server/routes/pages.js` (`GET` et `POST /login`, `/whoami`, `/logout` et `/out`), `private/login.html`, suite « login form and session cookie » (12 tests) dans `test/app.test.js`.
**Notes pour la suite** : le cookie n'est lu que s'il n'y a pas d'en-tête Basic (un Basic invalide n'est pas rattrapé par le cookie) ; `/whoami` renvoie 401 sans session ; `public/index.html` pointe encore vers `/create` (sous-tâche 6) ; les pages protégées doivent appeler `fetch` avec `X-Requested-With: fetch`.

**Status** : `[x] done`

---

## Sous-tâche 2 : Base de données et règles d'accès (quiz actifs, réactivation, renommage cohérent)

**Intent** : donner au serveur les fonctions manquantes pour désactiver et réactiver un quiz, lister les quiz d'un compte (y compris inactifs), exporter les questions d'un seul compte, et garder les quiz rattachés à leur auteur quand un compte est renommé.

**Expected Outcomes**
- Un quiz peut être désactivé (`active=0`) et réactivé sans perte de questions ni de scores.
- L'hébergement d'un quiz désactivé est refusé (`host-join` ne le lance pas), même par URL directe.
- Renommer un compte met à jour `kahootgames.username` dans la même opération.
- La liste « Mes quiz » ne montre que des quiz actifs ; l'admin peut lister tous les quiz d'un compte, actifs ou non.
- Une fonction renvoie les questions des quiz d'un compte donné (pour l'export).
- Les scores d'un compte (`dbQueryScoresOfUser`) et les quiz d'un compte (`dbQueryAllMyGames`) existent déjà et sont réutilisés tels quels pour les exports.
- Tests unitaires couvrant ces fonctions.

**Todo List**
1. Dans `server/kptdb.js`, ajouter `dbUpdateGameActive` (id, active), sur le modèle de `updateDbUserActive`, avec `runWrite`.
2. Vérifier que `dbQueryAllMyGames` (tous les quiz d'un compte, sans filtre `active`) convient pour la vue admin ; sinon l'ajuster plutôt que d'en créer une autre.
3. Ajouter une requête des questions des quiz d'un compte (jointure `kahootquestions` / `kahootgames` sur `username`), avec le même ordre que `dbQueryAllQuestions`.
4. Modifier `updateDbUserName` pour mettre aussi à jour `kahootgames.username`, dans une transaction `better-sqlite3`, en conservant le comportement actuel quand l'ancien nom n'existe pas ou que le nouveau est déjà pris.
5. Dans `server/sockets/host.js` (`host-join`), refuser un quiz désactivé. Vérifier aussi `host-join-game` et les autres points d'entrée qui ouvrent un quiz.
6. Dans `server/quizAccess.js`, décider si `getManagedQuiz` refuse les quiz inactifs pour l'édition (un créateur ne doit plus modifier un quiz supprimé ; l'admin le peut toujours, pour la réactivation). Documenter la règle dans le code.
7. Tests : `test/kptdb.test.js` (désactivation, réactivation, renommage qui transfère les quiz, renommage vers un nom déjà pris, questions d'un compte) et `test/app.test.js` (hébergement refusé d'un quiz inactif).

**Relevant Context**
- `server/kptdb.js` (CRLF) : `updateDbUserName` (l. 150), `updateDbUserActive` (l. 160), `dbQueryAllMyGames` (l. 226), `dbQueryAllQuestions` (l. 180), `dbUpdateGame` (l. 257), helpers `query`, `runWrite`, `insertRows` (l. 85-133), schéma `kahootgames` (l. 6-11).
- `server/quizAccess.js` : `getManagedQuiz` (auteur ou admin).
- `server/sockets/host.js` : `host-join` (l. 14) appelle `getManagedQuiz` puis `dbQueryActiveQuestions`.
- `test/kptdb.test.js`, `test/helpers.js` (base temporaire via `KRAPHOOT_DB_PATH`).

**Réalisé** : dans `server/kptdb.js`, `dbUpdateGameActive`, `dbQueryQuestionsOfUser` et `updateDbUserName` (transaction ; renvoie `changes` pour le compte et `quizzes` pour les quiz déplacés, rien n'est modifié si le nouveau nom est déjà pris ou si l'ancien n'existe pas). Dans `server/quizAccess.js`, `getManagedQuiz` cache un quiz inactif à son auteur, l'admin le voit toujours ; `isActiveQuiz` est exporté. `host-join` refuse un quiz inactif, même pour l'admin. `dbQueryAllMyGames` convient tel quel pour la vue admin (pas de filtre `active`). 6 tests ajoutés (104 au total).
**Notes pour la suite** : `server/kptdb.js` est en réalité en LF dans le dépôt (la règle du projet le dit CRLF) ; son format a été conservé. Un auteur ne peut plus éditer ni envoyer d'image pour un quiz supprimé (`getManagedQuiz` le refuse) ; seul l'admin le peut, ce qui prépare la réactivation de la sous-tâche 4. `host-join-game` n'ouvre que des parties déjà créées par `host-join`, donc il est couvert.

**Status** : `[x] done`

---

## Sous-tâche 3 : Événements Socket.io de « Mes quiz »

**Intent** : permettre au créateur de supprimer logiquement un de ses quiz depuis sa page, avec un contrôle de propriété strict.

**Expected Outcomes**
- Un nouvel événement (par exemple `deleteQuiz`) désactive le quiz si le demandeur en est l'auteur (ou l'admin) ; un autre utilisateur ou un visiteur sans session est refusé.
- `requestDbNames` continue de ne renvoyer que les quiz actifs du compte connecté (le nom envoyé par le navigateur reste ignoré).
- L'accusé de réponse indique le résultat, pour que l'interface mette à jour la liste.
- Tests Socket.io : suppression par l'auteur réussie, par un tiers refusée, sans session refusée, et un quiz supprimé n'apparaît plus dans la liste.

**Todo List**
1. Ajouter l'événement dans `server/sockets/quiz.js` avec les wrappers `on` et `ack`, la validation de l'identifiant (entier) et `getManagedQuiz` pour la propriété.
2. Renvoyer un accusé `{ok, err}` ; si la session a expiré, émettre `sessionExpired` comme les autres événements.
3. Vérifier que `requestDbNames` ne renvoie que `active=1` (c'est déjà le cas via `dbQueryAllActiveGamesOfUser`).
4. Tests dans `test/app.test.js`, sur le modèle des tests de propriété existants (l. 365-402).

**Relevant Context**
- `server/sockets/quiz.js` : `requestDbNames` (l. 21), `updateQuizz` (l. 109), gestion de `sessionExpired`.
- `server/sockets/index.js` : wrappers `on` / `ack`.
- `test/app.test.js` : helpers `connect`, `waitFor`, `ask`.

**Réalisé** : événement `deleteQuiz` dans `server/sockets/quiz.js` : le client envoie l'identifiant du quiz (entier) et reçoit `{ok: true}` ou `{ok: false, err}` ; sans session, `sessionExpired` est aussi émis. Auteur ou admin seulement (`getManagedQuiz`), suppression logique via `dbUpdateGameActive`. Un second appel sur un quiz déjà supprimé est refusé pour l'auteur. 6 tests (110 au total), dans le sous-groupe « deleteQuiz (logical deletion) » de `test/app.test.js`.
**Notes pour la suite** : la page « Mes quiz » doit appeler `socket.emit('deleteQuiz', id, callback)` avec un entier (un identifiant en texte est refusé) puis retirer la ligne si `ok`. L'admin peut aussi supprimer par cet événement, mais la réactivation passera par la route HTTP de la sous-tâche 4.

**Status** : `[x] done`

---

## Sous-tâche 4 : Routes HTTP d'administration

**Intent** : fournir à la page admin les routes qui manquent, en réutilisant le middleware et les protections des routes admin existantes. Les exports et imports sont traités à la sous-tâche 5.

**Expected Outcomes**
- `GET /api/users` renvoie, en plus de `username` et `active`, le nombre de quiz de chaque compte (jamais de hash de mot de passe).
- Une route admin liste les quiz d'un compte donné (actifs et inactifs), avec nom, description, état, nombre de questions.
- Une route admin POST (avec `requireFetchHeader`) désactive ou réactive un quiz.
- Une route admin renvoie les dernières lignes du log pour l'afficher dans la page, avec une taille limitée et sans charger tout le fichier en mémoire ; `GET /log` (téléchargement complet) reste disponible.
- Tests : accès refusé aux non-admin, CSRF respecté, aucun hash exposé, limite de taille du log.

**Todo List**
1. Étendre `dblistUsers` (ou ajouter une requête) pour compter les quiz par compte, sans exposer `password`.
2. Ajouter dans `server/routes/admin.js` : liste des quiz d'un compte, activation ou désactivation d'un quiz (POST, `requireFetchHeader`, `jsonBody`, validation de l'identifiant et du booléen).
3. Ajouter la lecture des dernières lignes du log, avec une limite fixe ; gérer « fichier absent » avec un message clair, cohérent avec `GET /log`.
4. Journaliser l'action admin (compte et quiz concernés) sans mot de passe ni hash.
5. Tests dans `test/app.test.js`, sur le modèle de la suite « admin API and CSRF protection » (l. 151-231).

**Relevant Context**
- `server/routes/admin.js` : routes existantes, `adminMiddleware`, `requireFetchHeader`, `jsonBody`, `sendJson`.
- `server/routes/exports.js` : toutes les routes d'export (séparateur `;`).
- `server/httpHelpers.js`, `server/validation.js`, `server/users.js`.
- `config.js` : `Config.logPath` (variable `KRAPHOOT_LOG_PATH`).

**Réalisé** (routes dans `server/routes/admin.js`, requêtes dans `server/kptdb.js`) :
- `GET /api/users` : chaque compte a en plus `quizCount` (tous ses quiz, supprimés compris), triés par nom.
- `GET /api/users/:username/games` : quiz d'un compte, `{id, name, description, active, questions}` (`questions` = questions actives), actifs ou non. Nom invalide : 400 ; compte inconnu : liste vide.
- `POST /api/updateGameActive` `{id, active}` : `id` entier > 0, `active` exactement 0 ou 1 ; 404 si le quiz n'existe pas ; admin + `X-Requested-With: fetch` + même origine. L'action est journalisée (admin, quiz, compte du quiz).
- `GET /api/log?lines=N` : renvoie `{ok, truncated, size, lines}` ; seuls les 256 Ko de fin du fichier sont lus, 200 lignes par défaut, 500 au maximum, la première ligne coupée est retirée ; 400 si le fichier n'existe pas. `GET /log` (téléchargement) est inchangé.
- Tests : 10 de plus dans `test/app.test.js` et 1 dans `test/kptdb.test.js` (121 au total).
**Notes pour la suite** : `/api/users` n'a plus le même format, `public/js/editUsers.js` ignore la colonne en plus (rien à changer) ; la page admin (sous-tâche 7) devra envoyer `id` et `active` en nombres JSON (pas en texte) et gérer le 400 de `/api/log` quand il n'y a pas de log.

**Status** : `[x] done`

---

## Sous-tâche 5 : Exports et imports limités au compte connecté

**Intent** : empêcher un compte de lire les données d'un autre (quiz, questions, scores) ou d'écrire dans ses quiz. Aujourd'hui `/games/export`, `/questions/export` et `/scores/export` renvoient les données de tous les comptes à n'importe quel utilisateur connecté, et `POST /questions` accepte un `quizz_id` quelconque.

**Expected Outcomes**
- `GET /games/export`, `GET /questions/export` et `GET /scores/export` : l'admin reçoit toutes les données ; tout autre compte reçoit uniquement celles de ses propres quiz (quiz, questions, scores de ses quiz). Aucune erreur 403 : le résultat est simplement filtré.
- `GET /games/export/me` et `GET /scores/export/me` restent inchangés (données du compte connecté, admin compris) ; un export équivalent « mes questions » est disponible pour la page « Mes quiz ».
- Un export vide (aucun quiz) renvoie un CSV vide valide, sans erreur 500. Aujourd'hui `parser.parse([])` lève une exception sur les routes qui n'ont pas de `try/catch`.
- `POST /questions` (import de questions) : chaque ligne doit avoir un `quizz_id` entier correspondant à un quiz que le compte peut gérer (`getManagedQuiz` : auteur, ou admin). Si une ligne est invalide ou appartient à un autre compte, le fichier entier est refusé (400/403, message clair) et rien n'est inséré.
- `POST /games` (import de quiz) : les quiz sont toujours créés au nom du compte connecté, quelles que soient les colonnes du CSV (par exemple `username` ou `id`).
- Tests : un compte A n'obtient jamais de ligne du compte B sur les trois exports globaux ; l'admin obtient tout ; import de questions refusé vers un quiz d'un autre compte (aucune ligne insérée) ; import accepté vers son propre quiz ; import de quiz avec une colonne `username` forgée rattaché au compte connecté.

**Todo List**
1. Ajouter à `server/kptdb.js` (CRLF) la requête des questions d'un compte (déjà prévue à la sous-tâche 2) ; réutiliser `dbQueryScoresOfUser` et `dbQueryAllMyGames` sans nouvelle fonction.
2. Dans `server/routes/exports.js`, factoriser l'envoi du CSV (même en-têtes, séparateur `;`, cas « aucun résultat »), puis filtrer chaque route globale : `getAUthor(req) === ADMIN_USER` → requête globale, sinon requête du compte. Ajouter `GET /questions/export/me` pour l'export de ses questions.
3. Dans `server/routes/imports.js`, `POST /questions` : avant `dbInsertQuestion`, valider chaque ligne (`quizz_id` entier, quiz accessible via `getManagedQuiz`) et refuser le fichier entier au premier échec. Mettre en cache les quiz déjà vérifiés pour ne pas répéter la lecture.
4. Dans `POST /games`, vérifier par test que seules les colonnes `name`, `description` et `active` sont lues et que l'auteur vient toujours de la session.
5. Corriger au passage le test de `exports need a login` pour couvrir aussi `/questions/export/me`.
6. Tests dans `test/app.test.js`, suite « CSV exports » (l. 275-290), et nouvelle suite pour les imports (comptes `alice` et `bob` déjà utilisés par les tests).
7. Mettre à jour les liens : `private/index.html` (exports du compte) et `admin/index.html` (exports globaux) pointent déjà vers les bonnes URL ; ajouter le lien d'export des questions du compte.

**Relevant Context**
- `server/routes/exports.js` : `/scores/export` (l. 10), `/scores/export/me` (l. 26), `/questions/export` (l. 49), `/games/export` (l. 66), `/games/export/me` (l. 82).
- `server/routes/imports.js` : `POST /games` (l. 17), `POST /questions` (l. 114) ; `/uploadFileAction` (l. 209) donne déjà le modèle de contrôle de propriété avec `getManagedQuiz`.
- `server/kptdb.js` : `dbQueryAllQuestions` (l. 180), `dbQueryAllGames` (l. 221), `dbQueryAllMyGames` (l. 226), `dbInsertGame` (l. 252), `dbQueryScores` (l. 313), `dbQueryScoresOfUser` (l. 318), `INSERT_QUESTION_SQL` (l. 135).
- `server/quizAccess.js` : `getManagedQuiz`. `server/auth.js` : `ADMIN_USER`.
- `test/app.test.js` : suite « CSV exports » (l. 275-291).

**Points d'attention**
- L'import de questions se fait par lot : il faut valider toutes les lignes avant la première insertion, sinon un fichier mixte serait inséré en partie.
- Le CSV d'un quiz importé (`/games`) ne contient pas les questions : l'import de questions se fait ensuite avec les `quizz_id` du compte, qu'on lit dans son export de quiz.

**Réalisé** :
- `server/routes/exports.js` : fonctions communes `toCsv` / `sendCsv` (séparateur `;`, aucun résultat = CSV vide 200, plus d'exception). `/games/export`, `/questions/export` et `/scores/export` renvoient tout à `admin`, sinon uniquement les données du compte (pas de 403). Nouvelle route `GET /questions/export/me` (`dbQueryQuestionsOfUser`, déjà créée à la sous-tâche 2).
- `server/routes/imports.js`, `POST /questions` : avant toute insertion, chaque ligne doit avoir un `quizz_id` entier géré par le compte (`getManagedQuiz`, avec cache par quiz) ; sinon 403, message en français avec le numéro de ligne, rien n'est inséré. Un quiz supprimé est refusé à son auteur, accepté pour l'admin.
- `POST /games` n'a pas eu besoin de changement (l'auteur vient déjà de la session) ; un test le prouve avec des colonnes `id` et `username` forgées.
- `private/index.html` : le lien d'export des questions pointe vers `/questions/export/me`.
- 10 tests ajoutés (131 au total) dans `test/app.test.js` : sous-suite « global exports are limited to the account » et suite « CSV imports ».
**Notes pour la suite** : un CSV d'import dont une cellule `quizz_id` est vide ou non entière est refusé en entier (403). Un export est un CSV vide (sans en-tête) quand le compte n'a pas de données.

**Status** : `[x] done`

---

## Sous-tâche 6 : Page « Mes quiz » (`/kptadmin`)

**Intent** : donner à chaque créateur de quiz une page propre pour gérer ses quiz, avec le même style que les autres pages, et supprimer l'ancienne page `/create`.

**Expected Outcomes**
- En tête de page : « Connecté : nom du compte » (via `/whoami`) et un lien « Se déconnecter » (`/logout`) ; pour `admin` seulement, un lien « Administration ».
- Liste de ses quiz actifs (nom, description) avec, pour chacun : « Lancer » (`/host/?id=`), « Modifier » (`/create/quiz-editor/?id=`), « Supprimer » (confirmation, suppression logique, liste mise à jour).
- Bouton « Ajouter un quiz » (`/create/quiz-creator/`).
- Liens vers ses exports (`/games/export/me`, `/scores/export/me`, `/questions/export/me`), ses imports (quiz, questions) et l'envoi d'images.
- Aucun texte utilisateur inséré avec `innerHTML` ; messages d'erreur dans la page ; rechargement si `sessionExpired`.
- `/create` redirige vers `/kptadmin`, ce qui garde valides les anciens liens (`../` depuis l'éditeur et le créateur de quiz, signets). L'accueil (`public/index.html`) pointe directement vers `/kptadmin`.

**Todo List**
1. Remplacer `private/index.html` par la nouvelle page, avec un script client dédié dans `public/js/` (par exemple `myQuizzes.js`) qui reprend la logique de `create.js` (`requestDbNames`, lancement) et ajoute modifier, supprimer et ajouter.
2. Brancher « Supprimer » sur l'événement de la sous-tâche 3, avec recharger la liste.
3. Remplacer la route `/create` par une redirection vers `/kptadmin` ; supprimer `private/create.pug` et `public/js/create.js` une fois leurs fonctions reprises (garder `redirectPage` et `quiz-creator.pug`, utilisés ailleurs).
4. Mettre à jour le lien de `public/index.html` (l. 33) et les liens de retour qui pointent vers `../`.
5. Tests : `/kptadmin` sans identifiants (401 sans `Accept`, redirection avec `Accept: text/html`), avec un compte actif (200) ; `/create` redirige. Adapter le test existant « the pug pages are rendered with the logged-in user » (l. 144-148) qui vérifie `/create`.
6. Vérification manuelle : connexion, déconnexion, reconnexion avec un autre compte, suppression d'un quiz, lancement d'une partie.

**Relevant Context**
- `server/routes/pages.js` : `/kptadmin` (l. 22), `/create` (l. 27), `redirectPage`.
- `private/index.html` (page actuelle), `private/create.pug` et `public/js/create.js` (liste et lancement, à reprendre), `private/quiz-editor.html` et `public/js/edit.js` (éditeur, `?id=`), `private/quiz-creator.pug` et `public/js/quizCreator.js`.
- `public/js/host.js` (liens vers l'éditeur, retour à `/`), `public/js/lobby.js`.
- `public/css/host.css` (`.gameDiv`, `.gameButton`, `.gameDescription`), `common.css`, `background.css`.

**Réalisé** :
- `private/index.html` : page « Mes quiz » (nom du compte, « Administration » pour `admin` seulement, « Se déconnecter », liste, « Ajouter un quiz », liens d'envoi d'image, d'imports et d'exports du compte). Script `public/js/myQuizzes.js` : `/whoami` pour le nom, `requestDbNames` pour la liste, « Lancer » (`/host/?id=`), « Modifier » (`/create/quiz-editor/?id=`), « Supprimer » (confirmation puis `deleteQuiz`, liste rechargée, message d'erreur dans la page), rechargement sur `sessionExpired`. Tout texte utilisateur passe par `textContent`.
- Styles ajoutés à `public/css/host.css` (`.accountBar`, `.gameName`, `.gameActions`, `.btnSecondary`, `.btnDanger`, `.accountLinks`).
- `GET /create` redirige vers `/kptadmin` (302, session requise) ; `private/create.pug` et `public/js/create.js` supprimés (`redirectPage` et `quiz-creator.pug` conservés).
- `public/index.html` pointe vers `/kptadmin` ; `edit.js` et `quizCreator.js` (annulation) renvoient vers `/kptadmin`.
- Tests : 3 tests ajoutés et 1 adapté dans `test/app.test.js` (134 au total). `node --check` OK sur `myQuizzes.js`, `edit.js`, `quizCreator.js`.
**Notes pour la suite** : la vérification manuelle (point 6) reste à faire dans un navigateur, avec la sous-tâche 8. Le lien « Administration » mène à `/admin`, qui est encore l'ancienne page de liens jusqu'à la sous-tâche 7. `public/css/host.css` a été remis en LF (il contenait une seule fin de ligne CRLF).

**Status** : `[x] done`

---

## Sous-tâche 7 : Page « Administration » (`/admin`)

**Intent** : donner à l'admin une vraie page pour gérer les comptes et les données, en remplaçant la page de liens et la page `editUsers`, tout en gardant l'API existante.

**Expected Outcomes**
- Section **Comptes** : tableau (nom, état actif, nombre de quiz) avec actions : renommer, changer le mot de passe, activer ou désactiver ; le compte `admin` ne peut être ni renommé ni désactivé (déjà refusé côté serveur, à refléter dans l'interface) ; lien « Créer un compte » vers le formulaire existant `/user/create`.
- Section **Quiz d'un compte** : sélection d'un compte puis liste de ses quiz (actifs et inactifs) avec réactivation ou désactivation.
- Section **Logs** : dernières lignes affichées dans la page, boutons « Télécharger » (`/log`) et « Vider » (`POST /initlog`, confirmation).
- Section **Données** : imports (quiz, questions, images), exports globaux (quiz, questions, scores) et vidange des tables (`POST /truncate`, confirmation explicite).
- Messages de succès ou d'erreur affichés dans la page ; aucun texte utilisateur inséré avec `innerHTML`.
- Le lien `/phplite/` de l'ancienne page est supprimé (demande de l'utilisateur après la sous-tâche 8).
- `/editUsers` redirige vers `/admin` ; aucun lien mort.

**Todo List**
1. Remplacer `admin/index.html` (CRLF) par la nouvelle page, avec un script client dédié dans `public/js/` (par exemple `adminPage.js`), en reprenant les fonctions de `public/js/editUsers.js` (les routes POST attendent déjà `X-Requested-With: fetch`).
2. Brancher la section Comptes sur `/api/users`, `/api/updateDbUserName`, `/api/updateUserPassword`, `/api/updateUserActive`.
3. Brancher la section « Quiz d'un compte » sur les routes de la sous-tâche 4.
4. Brancher les sections Logs et Données sur les routes existantes et la nouvelle lecture du log.
5. Rediriger `/editUsers` vers `/admin` ; retirer `admin/editUsers.html` et `public/js/editUsers.js` une fois leurs fonctions reprises.
6. Vérification manuelle : désactivation et réactivation d'un quiz, renommage d'un compte (ses quiz le suivent), lecture du log, compte dont le nom contient `<` (aucune injection).

**Relevant Context**
- `admin/index.html`, `admin/editUsers.html` (CRLF) et `public/js/editUsers.js`.
- `server/routes/admin.js`.
- `private/user_create.html`, `private/games_import.html`, `private/questions_import.html`, `private/picture_upload.html` (formulaires existants, à relier).
- `public/css/host.css`, `common.css`, `background.css`, `nobackground.css`.

**Réalisé** :
- `admin/index.html` (CRLF conservé, relu : 81 lignes CRLF) : nouvelle page avec le fond animé, barre « Connecté : … / Mes quiz / Se déconnecter » et quatre sections. **Comptes** : tableau (compte, actif, nombre de quiz) avec Renommer, Mot de passe, Activer/Désactiver (Renommer et Désactiver sont inactifs pour `admin`) et lien « Créer un compte ». **Quiz d'un compte** : liste déroulante des comptes, quiz actifs et supprimés avec Désactiver/Réactiver. **Logs** : dernières lignes dans la page (`/api/log`), Actualiser, Télécharger (`/log`), Vider (`POST /initlog`, confirmation). **Données** : liens d'envoi d'image, d'imports et d'exports globaux, liens JSON (le lien PHPLite a été retiré), et « Vider toutes les tables » (`POST /truncate`) qui demande de taper `VIDER`.
- `public/js/adminPage.js` : reprend les routes d'`editUsers.js` (`/api/users`, `/api/updateDbUserName`, `/api/updateUserPassword`, `/api/updateUserActive`) et ajoute `/api/users/:username/games`, `/api/updateGameActive` (`id` et `active` envoyés en nombres JSON), `/api/log` (le 400 sans log donne « Aucun log disponible. »). Les messages de succès ou d'erreur s'affichent dans la page ; tout texte venant de la base passe par `textContent` ; un 401 ou 403 recharge la page. Le mot de passe est envoyé en clair en JSON et haché par le serveur.
- `public/css/admin.css` : styles de la page.
- `GET /editUsers` redirige vers `/admin` (admin seulement) ; `admin/editUsers.html` et `public/js/editUsers.js` supprimés.
- Tests : 2 de plus dans `test/app.test.js` (136 au total) ; `node --check public/js/adminPage.js` OK.
**Notes pour la suite** : la vérification manuelle (point 6) reste à faire dans un navigateur, avec la sous-tâche 8. La documentation cite encore `editUsers.js` (`AGENTS.md` l. 22, `TODO.md` l. 32, `ARCHITECTURE.md` l. 91 et 216, `README.md` l. 68) : à corriger à la sous-tâche 8. `adminPath` reste utilisé par `GET /admin`.

**Status** : `[x] done`

---

## Sous-tâche 8 : Navigation, documentation et vérification finale

**Intent** : relier les pages entre elles, mettre à jour la documentation du projet et valider l'ensemble.

**Expected Outcomes**
- Un utilisateur connecté passe de « Mes quiz » à « Administration » (s'il est admin) et inversement, et peut se déconnecter depuis chaque page.
- La documentation décrit le nouveau modèle de connexion, les routes, la suppression logique et la règle de renommage.
- `npm run lint` et `npm test` passent ; chaque JS client est validé avec `node --check`.

**Todo List**
1. Ajouter les liens de navigation et de déconnexion entre les deux pages ; le lien « Administration » n'apparaît que pour `admin`.
2. Mettre à jour `AGENTS.md` et `.bob/rules-agent/AGENTS.md` : modèle d'authentification (formulaire plus cookie, Basic accepté), nouvelles pages et routes, nouveaux événements Socket.io, comportement de `getManagedQuiz` pour un quiz inactif, export des questions par compte, nombre de tests.
3. Mettre à jour `README.md` (ligne des routes principales : `/create` et `/editUsers` changent, `/login` s'ajoute).
4. Lancer `npm run lint`, `npm test` et `node --check` sur chaque fichier de `public/js/` modifié.
5. Vérification manuelle de bout en bout : un compte créateur et le compte admin ; création, modification, suppression logique d'un quiz, réactivation par l'admin, renommage d'un compte, déconnexion puis reconnexion.

**Relevant Context**
- `AGENTS.md`, `.bob/rules-agent/AGENTS.md`, `README.md` (l. 68).
- `public/index.html` (lien d'accès).

**Réalisé** :
- Navigation : « Mes quiz » (`/kptadmin`) et « Administration » (`/admin`) ont chacune la barre « Connecté : … », « Se déconnecter » et le lien vers l'autre page (« Administration » n'apparaît que pour `admin`). Les anciennes adresses `/create` et `/editUsers` redirigent. Les formulaires d'import, d'envoi d'image et de création de compte gardent leur lien « revenez en arrière » existant.
- Documentation : `AGENTS.md` (pages, authentification par formulaire plus cookie, Basic accepté, exports par compte, import de questions refusé en entier, suppression logique et `getManagedQuiz`, renommage, routes admin, 136 tests), `.bob/rules-agent/AGENTS.md` (136 tests), `.bob/rules-plan/AGENTS.md` (authentification), `README.md` (routes, connexion, suppression logique, exports), `ARCHITECTURE.md` (sécurité, arborescence), `TODO.md` (`adminPage.js`).
- Validation : `npm run lint` sans erreur, `npm test` 136 tests réussis, `node --check` sur tous les fichiers de `public/js/`.
**Reste à faire par l'utilisateur** : le point 5 (vérification manuelle de bout en bout dans un navigateur, avec un compte créateur et le compte admin) n'a pas été fait ici. Définir `KRAPHOOT_SESSION_SECRET` en production, sinon les sessions sont perdues à chaque redémarrage.

**Status** : `[x] done`

---

## Questions ouvertes

Aucune : les exports et imports limités au compte connecté (admin : vue globale) sont décidés et traités à la sous-tâche 5.
