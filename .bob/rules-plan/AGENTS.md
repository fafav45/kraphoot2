# Project Architecture Rules (Non-Obvious Only)
- Live game state (`LiveGames`, `Players`) is in-memory in the single Node process; no persistence, no multi-instance scaling (host/player matching is by `socket.id`/pin).
- `dbo.*` in `kptdb.js` is synchronous better-sqlite3 wrapped in callbacks; `auth.js` relies on the callback running synchronously. Making the DB async breaks auth (fails closed, always 401).
- Auth in `auth.js`: login form (`/login`) or HTTP Basic (scripts/tests) checked against `kahootusers` (bcrypt), then a signed HttpOnly `kpt_session` cookie (HMAC with `KRAPHOOT_SESSION_SECRET`, `KRAPHOOT_SESSION_HOURS` default 12). The same cookie authenticates socket.io hosts/editors (`io.use` â†’ `socket.kptUser`), so hosting/editing requires first loading a protected page; sessions expire after 12 h and, without the env secret, on every restart.
- Ownership model: games/quizzes belong to `username`; host and quiz-editing socket events enforce author-or-admin. Player events are intentionally unauthenticated (pin-based).
- CSRF model: same-origin check on all non-GET requests and in `io.use`, plus `X-Requested-With` for admin POSTs (`/truncate`, `/initlog`, `/api/update*`). No tokens.
- Deployed on cPanel/CloudLinux Passenger (`.htaccess`), port comes from `config.kahootServerPort` (env `PORT`, default 3000); `config.js` MySQL settings were removed (leftovers from a former MySQL backend).
- Socket.io 2.5: upgrading to 3+/4 changes the client/server API and needs `public/js/*.js` clients updated.
- Open architectural debts: the question countdown is still driven by the host's browser (`updateTime`/`timeUp`; the server only validates answer times against its own clock), reconnection of players during a game, `kptdb.js` boilerplate.
