# Architecture – Kraphoot

Ce document décrit l'architecture technique, l'organisation modulaire, le modèle de données, les flux temps réel et les mécanismes de sécurité de l'application **Kraphoot**.

---

## 1. Vue d'ensemble

Kraphoot est une application web temps réel de type quiz interactif inspirée de Kahoot. Elle repose sur :
- **Un serveur HTTP Express** servant les interfaces web (publiques, privées et d'administration) et des routes API/imports/exports.
- **Un serveur WebSocket Socket.io (v2.5)** assurant la synchronisation bidirectionnelle temps réel entre l'animateur (hôte) et les participants (joueurs).
- **Une base de données SQLite embarquée (`better-sqlite3`)** assurant la persistance des utilisateurs, quiz, questions et scores.
- **Une gestion d'état en mémoire (`LiveGames`, `Players`)** maintenant l'état vivant des parties en cours.

```mermaid
flowchart TB
    subgraph Clients["Navigateurs Clients"]
        Player["Joueurs (Public / Mobile)<br>JavaScript natif"]
        Host["Animateurs (Privé)<br>JavaScript natif / Pug"]
        Admin["Administrateur (Admin)<br>JavaScript natif"]
    end

    subgraph Server["Serveur Node.js (Express & Socket.io)"]
        HTTP["Serveur Express 4<br>(Routes HTTP, Auth, CSRF)"]
        WS["Socket.io 2.5<br>(Événements temps réel)"]
        MemoryState["État en mémoire<br>(LiveGames, Players)"]
    end

    subgraph Storage["Stockage"]
        SQLite[("Base SQLite<br>db/kraphoot.db")]
        Files["Système de fichiers<br>public/pictures/ (Images PNG)<br>tmp/uploads/ (Temporaires)"]
    end

    Player <-->|HTTP / WebSocket| Server
    Host <-->|HTTP Basic / Cookie / WebSocket| Server
    Admin <-->|HTTP Basic / Cookie / WebSocket| Server

    HTTP --> MemoryState
    WS --> MemoryState
    HTTP --> SQLite
    WS --> SQLite
    HTTP --> Files
```

---

## 2. Organisation du code

L'application est structurée selon une séparation modulaire claire :

```
kraphoot/
├── app.js                   # Point d'entrée principal (Express, HTTP, Socket.io)
├── config.js                # Configuration globale et chargeur .env
│
├── server/                  # Logique serveur modulaire
│   ├── auth.js              # Authentification HTTP Basic, cookies signés, middlewares
│   ├── kptdb.js             # Couche d'accès aux données SQLite (API synchrone par callbacks)
│   ├── paths.js             # Chemins de répertoires et initialisation des dossiers
│   ├── state.js             # Instances uniques de LiveGames et Players
│   ├── httpHelpers.js       # Utilitaires HTTP (getAUthor, sendJson, displayMessagePage)
│   ├── validation.js        # Validateurs de saisie (utilisateurs, mots de passe, chaînes)
│   ├── users.js             # Logique de gestion des comptes et hachage bcrypt
│   ├── quizAccess.js        # Contrôle d'accès et propriété des quiz (getManagedQuiz)
│   ├── gameLogic.js         # Algorithmes de jeu (PIN aléatoire, calcul des scores)
│   │
│   ├── routes/              # Découpage des routes HTTP Express
│   │   ├── pages.js         # Pages publiques, privées et redirection
│   │   ├── admin.js         # API JSON d'administration et actions de maintenance
│   │   ├── exports.js       # Exports CSV (quiz, questions, scores)
│   │   └── imports.js       # Imports CSV et téléversement d'images
│   │
│   ├── sockets/             # Gestionnaires d'événements Socket.io
│   │   ├── index.js         # Enregistrement, authentification io.use, wrappers on/ack
│   │   ├── host.js          # Événements hôte (création salon, lancement question, fin)
│   │   ├── player.js        # Événements joueur (rejoindre, répondre)
│   │   ├── quiz.js          # Événements de gestion des quiz (création, modification)
│   │   └── disconnect.js    # Gestion des déconnexions hôte et joueur
│   │
│   └── utils/               # Structures de données en mémoire
│       ├── LiveGames.js     # Classe de gestion des parties actives
│       └── Players.js       # Classe de gestion des joueurs connectés
│
├── scripts/
│   └── create-admin.js      # Script CLI de création/réinitialisation du compte admin
│
├── public/                  # Fichiers statiques publics (HTML, CSS, JS client, images)
│   ├── js/                  # Scripts navigateurs (hostGame.js, playerGame.js, etc.)
│   └── pictures/            # Images associées aux questions (<quizId>_<questionId>.png)
├── private/                 # Pages réservées aux utilisateurs connectés (index.html = « Mes quiz », login.html, quiz-creator.pug, etc.)
├── admin/                   # Pages statiques d'administration (index.html = page d'administration)
└── test/                    # Suite de tests automatisés (node --test)
```

---

## 3. Modèle de données (SQLite)

La persistance repose sur le fichier [`server/kptdb.js`](server/kptdb.js:1) qui initialise automatiquement les tables au démarrage :

```mermaid
erDiagram
    kahootusers {
        int user_id PK
        text user_login UK
        text user_password
        int user_active
    }

    kahootgames {
        int id PK
        text name
        text user_login FK
        text description
    }

    kahootquestions {
        int question_id PK
        int quizz_id FK
        text question
        text answer1
        text answer2
        text answer3
        text answer4
        int correct
        int question_time
        int ordre
        int active
    }

    kahootscores {
        int id PK
        int game_id FK
        text player_name
        int score
        text date
    }

    kahootusers ||--o{ kahootgames : "possède"
    kahootgames ||--o{ kahootquestions : "contient"
    kahootgames ||--o{ kahootscores : "enregistre"
```

### Fonctions d'accès aux données (`server/kptdb.js`)
L'API interne repose sur trois helpers factorisés :
- `query(sql, params, callback)` : Exécute des requêtes de lecture (`SELECT`).
- `runWrite(sql, params, callback, returnField)` : Exécute une modification unique (`INSERT`, `UPDATE`, `DELETE`).
- `insertRows(insertSql, rows, callback)` : Exécute des insertions par lot au sein d'une transaction SQLite.

---

## 4. Cycle de vie d'une partie temps réel

```mermaid
sequenceDiagram
    autonumber
    actor H as Animateur (Hôte)
    participant S as Serveur Kraphoot
    actor P as Joueur

    Note over H,S: Création du salon
    H->>S: WebSocket: host-join (quizId)
    S->>S: getManagedQuiz() & newGamePin()
    S-->>H: showGamePin (PIN, QR Code)

    Note over P,S: Connexion du joueur
    P->>S: WebSocket: player-join (PIN, pseudo)
    S->>S: Ajout joueur dans LiveGames & Players
    S-->>H: updatePlayerLobby (liste joueurs)
    S-->>P: player-joined (confirmation)

    Note over H,S: Lancement du jeu
    H->>S: startGame
    S-->>P: gameStarted
    H->>S: nextQuestion
    S->>S: Enregistre questionStart & questionTime
    S-->>P: nextQuestionPlayer (propositions)
    S-->>H: gameQuestions (données question & timer)

    Note over P,S: Réponse du joueur
    P->>S: playerAnswer (numéro réponse)
    S->>S: Vérifie éligibilité, délai grâce (2s) & calcule score
    S-->>H: updatePlayerAnswered (compteur)

    Note over H,S: Clôture de la question & Podium
    H->>S: timeUp
    S-->>P: questionOver (bonne réponse)
    S-->>H: questionOver (statistiques)
    H->>S: getTime (demande classement)
    S-->>H: Leaderboard
    H->>S: GameOver (fin de partie)
    S->>S: Enregistre scores dans kahootscores
    S-->>P: GameOver
```

### Règles du moteur de jeu :
- **Génération du PIN** : Tirage aléatoire par `crypto.randomInt` garantissant l'unicité parmi les parties actives (`newGamePin()`).
- **Calcul du score côté serveur** : Le client n'envoie jamais son propre temps. Le serveur compare `Date.now()` à `game.questionStart`.
- **Tolérance réseau** : Une réponse est acceptée jusqu'à `questionTime + ANSWER_GRACE_SECONDS` (2 secondes).
- **Formule du score** : Bonus proportionnel au temps restant, borné entre 0 et les points de la question (`scoreCalculation()`).

---

## 5. Sécurité et Contrôle d'accès

### Authentification & Sessions
- **Connexion par formulaire** (`GET` et `POST /login`) sur [`server/auth.js`](server/auth.js:1) : les identifiants sont vérifiés contre `kahootusers` avec `bcrypt` (`checkPassword()`), puis le cookie de session est posé. L'en-tête HTTP Basic reste accepté pour les scripts et les tests. Sans session, un navigateur est redirigé vers `/login?next=` (chemin interne uniquement), les autres clients reçoivent un 401, et un compte non admin sur une page d'administration une page 403. `/logout` supprime le cookie ; `GET /whoami` donne le compte connecté.
- **Cookie de session signé `kpt_session`** :
  - Contient le nom d'utilisateur signé par HMAC SHA-256 (`KRAPHOOT_SESSION_SECRET`).
  - Flag `HttpOnly` et `SameSite=Lax`.
  - Renouvelé automatiquement à chaque visite d'une page protégée.
  - Lu par le middleware `io.use()` de Socket.io pour authentifier les animateurs sur WebSocket.

### Contrôle des privilèges
- Les joueurs n'ont pas de compte et interagissent uniquement par leur socket joueur et le PIN.
- L'administration (`/admin`, `/api/*`, `/log`) requiert le rôle `admin` (`/editUsers` redirige vers `/admin`).
- Les exports CSV sont limités aux quiz du compte connecté, sauf pour l'admin ; l'import de questions vérifie chaque ligne avec `getManagedQuiz()` avant toute insertion.
- La suppression d'un quiz est logique (`active=0`) : `getManagedQuiz()` cache un quiz inactif à son auteur, l'admin le voit et peut le réactiver.
- La création et l'animation de quiz sont protégées par `getManagedQuiz()` : un utilisateur ne peut héberger ou modifier que ses propres quiz (sauf l'administrateur qui a accès à tous les quiz).

### Protection CSRF & Validation
- **Vérification d'origine** : Rejet automatique de toute requête HTTP non-GET dont l'en-tête `Origin` est externe.
- **En-tête AJAX requis** : Les routes de maintenance et de modification de comptes exigent `X-Requested-With: fetch`.
- **Protection XSS** : Les données dynamiques affichées côté client sont systématiquement injectées via `textContent` ou `document.createTextNode()`.
- **Téléversement de fichiers** :
  - Répertoire temporaire `tmp/uploads/` isolé hors de la racine publique.
  - Redimensionnement et conversion forcée en PNG via `sharp`.
  - Nettoyage garanti des fichiers temporaires à chaque fin de traitement (succès ou erreur).
