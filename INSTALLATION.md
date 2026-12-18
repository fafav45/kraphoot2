# Guide d'installation – Kraphoot

Ce guide décrit la procédure d'installation et de déploiement de **Kraphoot** pour un environnement de développement local ou un serveur de production (notamment cPanel / CloudLinux avec Phusion Passenger).

---

## 1. Prérequis

- **Node.js** : Version LTS **18.17 ou supérieure** (version de référence en production : `18.20.8`).
  - *Note* : La version de `better-sqlite3` (`11.10.0`) est strictement alignée sur Node.js 18.
- **npm** (inclus avec Node.js).
- **Système d'exploitation** : Linux (Ubuntu, Debian, CloudLinux/CentOS/AlmaLinux), macOS ou Windows.
- **Modules natifs** : Les paquets `bcrypt`, `better-sqlite3` et `sharp` utilisent des binaires précompilés (*prebuilds*). Aucun compilateur C++ n'est nécessaire si l'architecture système est standard (x64 / arm64).

> **Important** : Ne copiez **jamais** le répertoire `node_modules` d'un système d'exploitation à un autre ou entre versions différentes de Node.js. Exécutez toujours `npm install` sur la machine cible.

---

## 2. Installation pas à pas (Développement / Local)

### Étape 1 : Récupérer le code
Cloner ou copier le dépôt dans votre répertoire de travail :
```bash
git clone <url-du-depot> kraphoot
cd kraphoot
```

### Étape 2 : Installer les dépendances
```bash
npm install
```

### Étape 3 : Configurer l'environnement
Copiez le modèle de configuration [`.env.example`](.env.example:1) vers `.env` :
```bash
cp .env.example .env
```

Générez une clé secrète robuste pour la signature des sessions et renseignez-la dans `.env` :
```bash
# Générer une clé hexadécimale de 32 octets :
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Éditez le fichier `.env` :
```ini
KRAPHOOT_SESSION_SECRET=votre_cle_secrete_generee_ci_dessus
KRAPHOOT_LOG_PATH=./kraphoot.log
PORT=3000
```

### Étape 4 : Créer le compte administrateur initial
La création du compte `admin` s'effectue via le script [`scripts/create-admin.js`](scripts/create-admin.js:1) :
```bash
# Sous Linux / macOS :
KRAPHOOT_PASSWORD='VotreMotDePasseAdminSecurise' node scripts/create-admin.js

# Sous Windows (PowerShell) :
$env:KRAPHOOT_PASSWORD="VotreMotDePasseAdminSecurise"; node scripts/create-admin.js; Remove-Item Env:\KRAPHOOT_PASSWORD
```

### Étape 5 : Lancer l'application
```bash
node app.js
```
L'application démarre et écoute sur `http://localhost:3000`.

---

## 3. Déploiement en Production (cPanel / Phusion Passenger)

Kraphoot est configuré pour être exécuté par **Phusion Passenger** sous cPanel / CloudLinux.

### Structure du fichier `.htaccess`
Le fichier [`.htaccess`](.htaccess:1) à la racine du projet contient les directives Passenger :
```apache
PassengerAppRoot "/home/votre_user/kraphoot"
PassengerAppType node
PassengerStartupFile app.js
PassengerNodejs "/home/votre_user/nodevenv/kraphoot/18/bin/node"
```

### Procédure de mise en production :
1. **Dépôt des fichiers** : Transférer les sources sur le serveur (sans `node_modules` ni `.env`).
2. **Environnement virtuel Node.js** : Activer l'environnement Node.js 18 via l'interface cPanel *Setup Node.js App* ou en SSH :
   ```bash
   source /home/votre_user/nodevenv/kraphoot/18/bin/activate
   ```
3. **Installation des dépendances** :
   ```bash
   cd /home/votre_user/kraphoot
   npm install --production
   ```
4. **Configuration du fichier `.env`** :
   Créer le fichier `.env` et définir au minimum `KRAPHOOT_SESSION_SECRET` et `KRAPHOOT_LOG_PATH`.
5. **Initialisation de la base / compte admin** :
   ```bash
   KRAPHOOT_PASSWORD='MotDePasseRobuste' node scripts/create-admin.js
   ```
6. **Droits et répertoires** :
   S'assurer que le processus Passenger a les droits d'écriture sur :
   - `db/` (création et écriture dans `kraphoot.db` et journaux SQLite `-wal`/`-shm`)
   - `tmp/` (uploads temporaires et redémarrage)
   - `public/pictures/` (images des quiz)
7. **Redémarrage de l'application** :
   ```bash
   touch tmp/restart.txt
   ```

---

## 4. Vérification et Validation

Avant d'ouvrir le service aux utilisateurs :

### Exécuter la suite de tests automatisés :
```bash
npm test
```
*Toutes les suites de tests (authentification, CSRF, gestion des quiz, moteur de jeu, base de données) doivent être au vert.*

### Exécuter le linter :
```bash
npm run lint
```
*Le linter ESLint doit s'exécuter sans aucune erreur.*

### Contrôle des accès web :
- **Page d'accueil joueur** : Accéder à `http://localhost:3000/` (doit s'afficher sans invite de mot de passe).
- **Interface animateur** : Accéder à `http://localhost:3000/host` (demande une authentification HTTP Basic).
- **Interface administrateur** : Accéder à `http://localhost:3000/admin` (accessible uniquement avec le compte `admin`).
