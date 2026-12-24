# Kraphoot

Clone de [Kahoot](https://kahoot.com) écrit en Node.js : un animateur lance un quiz, les joueurs le rejoignent avec un PIN depuis leur navigateur et répondent en temps réel. Les points dépendent de la justesse et de la rapidité des réponses.

## Fonctionnalités

- **Joueurs** (sans compte) : rejoindre une partie avec un PIN et un pseudo, répondre aux questions, voir le classement.
- **Animateurs** (compte requis) :
  - créer et modifier des quiz et des questions, avec image ;
  - importer et exporter des quiz, des questions et des scores en CSV (séparateur `;`) ;
  - lancer et animer une partie (QR code d'accès, passage de question en question).
- **Administrateur** : gérer les utilisateurs (création, renommage, mot de passe, activation), consulter le journal, vider les tables, consulter les données brutes.

## Stack

| Couche | Technologie |
| --- | --- |
| Serveur | Node.js 18.17 ou plus (production : 18.20.8), CommonJS, Express 4 |
| Temps réel | socket.io 2.5 |
| Base de données | SQLite (`better-sqlite3` 11.10.0, fichier `db/kraphoot.db`) |
| Authentification | HTTP Basic, mots de passe `bcrypt`, cookie de session signé |
| Fichiers | `formidable` (upload), `sharp` (images en PNG), `csv-parser` et `@json2csv/plainjs` (CSV), `qrcode` |
| Templates | Pug (deux pages seulement) |
| Client | JavaScript pur, sans bundler |
| Hébergement | cPanel / CloudLinux Passenger (voir `.htaccess`) |

## Démarrage

Prérequis : **Node.js 18 LTS** (18.17 minimum), identique à la production. Sous Windows comme sous Linux, `bcrypt`, `better-sqlite3` et `sharp` sont installés avec des binaires précompilés : aucun compilateur n'est normalement nécessaire.

Ne copiez jamais `node_modules` d'une machine à l'autre : les modules natifs dépendent du système. Lancez `npm install` sur chaque machine.

`better-sqlite3` est fixé à la version **11.10.0**, la dernière compatible avec Node 18 (la 12 exige Node 20, la 13 exige Node 22). Ne la changez qu'en même temps que la version de Node du serveur.

```bash
npm install
cp .env.example .env      # puis renseigner KRAPHOOT_SESSION_SECRET
KRAPHOOT_PASSWORD='mot-de-passe-admin' node scripts/create-admin.js
node app.js
```

Le serveur écoute sur le port **3000**, ou celui de la variable `PORT`. L'application est ensuite disponible sur `http://localhost:3000`.

### Configuration

La configuration vient des variables d'environnement ou d'un fichier `.env` à la racine (non versionné, chargé par `config.js`). Les variables d'environnement réelles ont priorité.

| Variable | Rôle |
| --- | --- |
| `KRAPHOOT_SESSION_SECRET` | Secret de signature du cookie de session. Sans lui, un secret aléatoire est tiré à chaque démarrage et les sessions sont perdues au redémarrage. Pour en générer un : `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `KRAPHOOT_LOG_PATH` | Fichier de journal (facultatif) |
| `KRAPHOOT_SESSION_HOURS` | Durée de la session en heures (facultatif, 12 par défaut) |
| `PORT` | Port d'écoute (facultatif, 3000 par défaut ; ignoré par Passenger) |
| `KRAPHOOT_PASSWORD` | Mot de passe du compte `admin`, lu par `scripts/create-admin.js` uniquement |

### Production (Passenger)

L'application est lancée par Passenger (`PassengerStartupFile app.js`). Pour la redémarrer, modifier le fichier `tmp/restart.txt` (`touch tmp/restart.txt`). Les parties en cours sont gardées en mémoire et sont perdues au redémarrage.

## Pages et accès

| Dossier | Accès | Contenu |
| --- | --- | --- |
| `public/` | Libre | Page d'accueil, interface joueur, images des questions (`public/pictures/`) |
| `private/` | Utilisateur actif | Connexion (`/login`), « Mes quiz », création et édition de quiz, lancement et animation des parties, imports |
| `admin/` | Utilisateur `admin` | Administration : comptes, quiz de chaque compte, journal, données, maintenance |

Routes principales : `/login` (connexion), `/kptadmin` (« Mes quiz » : lancer, modifier, supprimer, ajouter un quiz, imports et exports du compte), `/admin` (administration), `/host` (lancer une partie), `/logout` (déconnexion). Les anciennes adresses `/create` et `/editUsers` redirigent vers `/kptadmin` et `/admin`.

## Authentification et sécurité

- La connexion se fait par le formulaire `/login` (un navigateur non connecté y est redirigé ; l'en-tête HTTP Basic reste accepté pour les scripts). Le serveur pose alors un cookie de session `kpt_session` (HttpOnly, SameSite=Lax, 12 h par défaut, renouvelé à chaque page protégée) qui authentifie aussi les connexions socket.io des animateurs.
- Les actions d'animation et d'édition vérifient que l'utilisateur est l'auteur du quiz ou l'admin. Les événements des joueurs ne demandent aucune authentification.
- Les mots de passe sont hachés côté serveur uniquement.
- Supprimer un quiz le désactive (suppression logique) : il disparaît des listes de son auteur mais reste en base, et l'admin peut le réactiver depuis `/admin`. Renommer un compte déplace aussi ses quiz.
- Les exports sont limités au compte connecté (`/games/export`, `/questions/export` et `/scores/export` ne renvoient tout qu'à l'admin). L'import de questions refuse tout le fichier si une ligne vise un quiz qui n'appartient pas au compte.
- Les requêtes autres que GET venant d'une autre origine sont refusées. Les actions destructrices (`POST /truncate`, `POST /initlog`, `POST /api/updateGameActive`) exigent en plus l'en-tête `X-Requested-With: fetch`.
- Ne jamais commiter `.env`, la base `db/kraphoot.db*` ni `phplite.txt` (anciens identifiants).

## Organisation du code

```
app.js              Point d'entrée : Express, socket.io, enregistrement des routes et des sockets
config.js           Configuration (variables d'environnement / .env)
server/auth.js      Authentification, session, contrôle d'origine et middlewares
server/kptdb.js     Accès SQLite (fonctions à callback, tables créées au chargement)
server/routes/      Routes HTTP : pages, admin, exports CSV, imports et upload
server/sockets/     Gestionnaires socket.io : hôte, joueur, déconnexion, création/édition de quiz
server/*.js         Outils partagés : chemins, état des parties, validation, utilisateurs, accès aux quiz, score
server/utils/       LiveGames et Players : état des parties en mémoire
scripts/            create-admin.js : création ou réinitialisation de l'admin
public/ private/ admin/   Pages et JavaScript client (public/js/)
sql/                Anciens exports MySQL (pas le schéma actuel)
```

Le vocabulaire de la base vient de Kahoot : `kahootgames` (quiz), `kahootquestions` (`quizz_id` avec deux « z »), `kahootscores`, `kahootusers`.

## Tests

`npm test` lance les tests automatiques (`node --test`, dossier [`test/`](test) : validation, score, base de données, authentification, routes HTTP et parties complètes via socket.io, sur une base SQLite temporaire). `npm run lint` lance ESLint. Voir [`TODO.md`](TODO.md) pour les chantiers prévus. [`AGENTS.md`](AGENTS.md) décrit les conventions du code pour les assistants IA.
