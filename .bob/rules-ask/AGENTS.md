# Project Documentation Rules (Non-Obvious Only)
- Stack: Express + socket.io 2.x + SQLite (`better-sqlite3`), entry point `app.js`. `README.md` (French) was rewritten and describes this.
- `app.js` is only the entry point; routes are in `server/routes/`, socket handlers in `server/sockets/`, shared helpers in `server/*.js`, in-memory game classes in `server/utils/`. Auth lives in `auth.js` (`adminAuth.js`/`privateAuth.js` are thin wrappers).
- `sql/*.sql` are old MySQL dumps (live schema is in `kptdb.js`); `*.drawio` are screen/flow diagrams.
- `notes_JFA.txt`, `todo.txt`, `phplite.txt` are personal notes (French); `phplite.txt` contains credentials – never quote it.
- `public/` = player pages, `private/` = any authenticated user, `admin/` = user `admin` only. "kahoot" in names (`kahootgames`, `quizz_id`) is the legacy naming for quizzes.
- Configuration is environment/`.env` based (`.env.example`); `config.js` no longer contains credentials, and the admin user is created with `scripts/create-admin.js`.
