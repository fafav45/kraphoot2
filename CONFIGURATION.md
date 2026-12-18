# Configuration – Kraphoot

Ce document détaille l'ensemble des options de configuration, variables d'environnement, constantes applicatives et fichiers de paramétrage de **Kraphoot**.

---

## 1. Mécanisme de configuration

La configuration globale de l'application est centralisée dans le module [`config.js`](config.js:1).

- **Fichier `.env`** : [`config.js`](config.js:1) intègre un lecteur minimal de fichier `.env` sans dépendance externe. Il charge les paires `CLE=VALEUR` présentes dans le fichier `.env` situé à la racine du projet.
- **Priorité des variables d'environnement** : Les véritables variables d'environnement définies au niveau du système d'exploitation ou du gestionnaire de processus ont toujours la priorité sur les valeurs définies dans le fichier `.env`.

---

## 2. Variables d'environnement

| Variable | Type / Format | Valeur par défaut | Description & Rôle |
|---|---|---|---|
| `KRAPHOOT_SESSION_SECRET` | Chaîne (hexadécimale recommandée) | `""` (chaîne vide) | **Obligatoire en production.** Clé secrète utilisée pour signer le cookie de session `kpt_session` (HMAC SHA-256). Si absente, un secret aléatoire est généré en mémoire à chaque démarrage, provoquant la déconnexion de tous les utilisateurs lors d'un redémarrage. |
| `KRAPHOOT_SESSION_HOURS` | Entier positif | `12` | Durée de validité (en heures) du cookie de session HTTP et WebSocket. Le cookie est automatiquement renouvelé à chaque chargement de page protégée. |
| `KRAPHOOT_LOG_PATH` | Chemin de fichier | `/home/obamalou/kraphoot.log` | Chemin du fichier de journalisation de l'application (consultable depuis l'interface administrateur via `/log`). |
| `PORT` | Entier | `3000` | Port d'écoute du serveur HTTP Express en local ou en conteneur. *Note : Ignoré lors d'une exécution sous Phusion Passenger.* |
| `KRAPHOOT_DB_PATH` | Chemin de fichier | `db/kraphoot.db` | **Réservé aux tests.** Permet de surcharger le chemin du fichier SQLite. Utilisé par la suite de tests automatisés ([`test/helpers.js`](test/helpers.js:1)) pour exécuter les tests sur une base temporaire isolée. |
| `KRAPHOOT_PASSWORD` | Chaîne | *(Aucune)* | Utilisé **uniquement** lors de l'exécution du script [`scripts/create-admin.js`](scripts/create-admin.js:1) pour définir le mot de passe initial du compte `admin`. |

---

## 3. Paramètres applicatifs et constantes de jeu

Certaines constantes internes définissent le comportement du moteur de jeu et sont configurées dans le code :

### Dans [`config.js`](config.js:1) :
- `config.pointsPerQuestion` (`100`) : Base de points attribuée pour une réponse correcte.
- `config.bonusPerQuestion` (`100`) : Plafond du bonus de rapidité ajouté à la note de base.
- `config.kahootServer` (`"node"`) : Indique l'environnement d'exécution (`node` pour local, `cpanel` pour hébergeur).

### Dans [`server/gameLogic.js`](server/gameLogic.js:1) :
- `ANSWER_GRACE_SECONDS` (`2`) : Délai de grâce (en secondes) accordé après l'expiration du temps d'une question pour compenser la latence réseau des joueurs mobiles.
- `newGamePin()` : Génère un code PIN numérique de 5 chiffres (`10000` à `99999`) tiré via `crypto.randomInt` et vérifie son unicité parmi les salons actifs.

---

## 4. Fichiers de configuration du projet

### `.htaccess` (Serveur Web / Passenger)
Définit la configuration du moteur Phusion Passenger sous Apache / CloudLinux :
- `PassengerAppRoot` : Répertoire racine de l'application sur le serveur.
- `PassengerStartupFile` : Point d'entrée Node.js (`app.js`).
- `PassengerNodejs` : Chemin absolu vers l'interpréteur Node.js 18.

### `.gitattributes` & `.editorconfig` (Fins de ligne)
Le projet applique une politique stricte sur les fins de ligne :
- **LF (`\n`)** par défaut pour la majorité des fichiers sources (JavaScript, Markdown, JSON, CSS, Pug).
- **CRLF (`\r\n`)** réservé spécifiquement à :
  - [`server/kptdb.js`](server/kptdb.js:1)
  - `admin/*.html`
  - `.gitignore`

### `eslint.config.js` (Qualité de code)
Configuration moderne ESLint 9 (Flat Config) :
- Analyse statique de tous les fichiers JavaScript serveur (`server/**/*.js`, `app.js`, etc.) et des tests (`test/**/*.js`).
- Le répertoire `public/` (scripts navigateurs sans module bundler) est exclu de l'analyse ESLint.
