/*
 * Shared authentication helpers.
 *  - login form (POST /login, see routes/pages.js) or HTTP Basic auth (scripts, tests) against kahootusers (bcrypt)
 *  - a signed, HttpOnly session cookie, set on login and renewed on every authenticated HTTP request;
 *    protected routes accept it, and socket.io reads it at connection time to know WHO is connected (see sockets/index.js)
 */
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const dbo = require('./kptdb');
const Config = require('../config');

const ADMIN_USER = 'admin';
const COOKIE_NAME = 'kpt_session';
const SESSION_MAX_AGE_MS = Config.sessionHours * 60 * 60 * 1000;

let SECRET = Config.sessionSecret;
if (!SECRET) {
    // sessions are then invalidated at each restart (users are simply re-authenticated by their browser)
    console.warn('KRAPHOOT_SESSION_SECRET is not set: using a random secret for this process');
    SECRET = crypto.randomBytes(32).toString('hex');
}

/* "Authorization: Basic xxx" -> [username, password] (password may contain ':') */
function decodeCredentials(authHeader) {
    const encoded = String(authHeader || '').trim().replace(/^Basic\s+/i, '');
    const decoded = Buffer.from(encoded, 'base64').toString('utf8');
    const i = decoded.indexOf(':');
    if (i < 0) return [decoded, ''];
    return [decoded.slice(0, i), decoded.slice(i + 1)];
}

/* returns the username if the username / password are valid and the user is active, else null */
function checkPassword(username, password) {
    if (!username || !password) return null;
    let ok = false;
    // dbQueryUser calls its callback synchronously (better-sqlite3 is synchronous)
    dbo.dbQueryUser(username, (row) => {
        try {
            if (row && row.password) ok = bcrypt.compareSync(password, row.password);
        } catch (e) {
            ok = false;
        }
    });
    return ok ? username : null;
}

/* same, from an "Authorization: Basic xxx" header */
function verifyCredentials(authHeader) {
    const [username, password] = decodeCredentials(authHeader);
    return checkPassword(username, password);
}

/* ------------------------------ session cookie ------------------------------ */

function sign(payload) {
    return crypto.createHmac('sha256', SECRET).update(payload).digest('hex');
}

function createSessionToken(username) {
    const payload = Buffer.from(JSON.stringify({ u: username, e: Date.now() + SESSION_MAX_AGE_MS }), 'utf8').toString('hex');
    return payload + '.' + sign(payload);
}

function parseCookies(header) {
    const cookies = {};
    String(header || '').split(';').forEach((part) => {
        const i = part.indexOf('=');
        if (i < 0) return;
        cookies[part.slice(0, i).trim()] = part.slice(i + 1).trim();
    });
    return cookies;
}

/* returns the (still active) username stored in a valid session cookie, else null */
function getSessionUser(cookieHeader) {
    const token = parseCookies(cookieHeader)[COOKIE_NAME];
    if (!token) return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;

    const given = Buffer.from(parts[1]);
    const expected = Buffer.from(sign(parts[0]));
    if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;

    let username = null;
    try {
        const session = JSON.parse(Buffer.from(parts[0], 'hex').toString('utf8'));
        if (typeof session.u !== 'string' || !(session.e > Date.now())) return null;
        username = session.u;
    } catch (e) {
        return null;
    }

    // user may have been deactivated since the cookie was issued (dbQueryUser only returns active users)
    let active = false;
    dbo.dbQueryUser(username, (row) => { active = !!row; });
    return active ? username : null;
}

function setSessionCookie(req, res, username) {
    res.cookie(COOKIE_NAME, createSessionToken(username), {
        httpOnly: true,
        sameSite: 'lax',
        secure: !!(req.secure || req.headers['x-forwarded-proto'] === 'https'),
        maxAge: SESSION_MAX_AGE_MS,
        path: '/'
    });
}

function clearSessionCookie(res) {
    res.clearCookie(COOKIE_NAME, { path: '/' });
}

/*
 * CSRF / cross-site WebSocket protection: browsers always send Origin (or at least Referer) on cross-site
 * POST and WebSocket requests. Non-browser clients send neither and have to authenticate on their own.
 */
function isSameOrigin(headers) {
    const source = headers.origin || headers.referer;
    if (!source) return true;
    let sourceHost;
    try {
        sourceHost = new URL(source).host;
    } catch (e) {
        return false; // e.g. "Origin: null"
    }
    return [headers.host, headers['x-forwarded-host']].filter(Boolean).includes(sourceHost);
}

/* ------------------------------ middleware ------------------------------ */

function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* a browser navigation (not fetch / scripts / tests): it is sent to the login form instead of getting a 401 */
function wantsHtml(req) {
    return req.method === 'GET' && String(req.headers.accept || '').includes('text/html');
}

/* the Basic header, if sent, decides; otherwise the session cookie. Returns the username or null */
function authenticate(req) {
    if (req.headers.authorization) return verifyCredentials(req.headers.authorization);
    return getSessionUser(req.headers.cookie);
}

function sendMessagePage(res, status, title, msg, links) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(status).send(`<!DOCTYPE html>
    <html>
    <head>
        <title>Kraphoot</title>
        <link rel = "stylesheet" href = "/css/nobackground.css">
        <link rel = "stylesheet" href = "/css/common.css">
        <link rel = "stylesheet" href = "/css/host.css">
        <link href="https://fonts.googleapis.com/css?family=Montserrat" rel="stylesheet">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body>
        <main id="myContainer" class="MainContainer">
            <h1 id = "mainTitle" class="title">Kraphoot</h1>
            <h3 id = "title" class="title">${escapeHtml(title)}</h3>
            <div class="cadre" style="border: 1px solid;width: 80%;margin: auto;">
                <p id="kptmsg">${escapeHtml(msg)}</p>
            </div>
            ${links || ''}
        </main>
    </body>
    </html>`);
}

function sendUnauthorized(req, res, title, msg) {
    // tells scripts how to authenticate
    res.set('WWW-Authenticate', 'Basic realm="admin_pages"');
    sendMessagePage(res, 401, title, msg);
}

/* adminOnly: only the 'admin' user is accepted, otherwise any active user */
function requireAuth(options) {
    const adminOnly = !!(options && options.adminOnly);
    return function (req, res, next) {
        const username = authenticate(req);
        if (username && (!adminOnly || username === ADMIN_USER)) {
            req.kptUser = username; // read with getAUthor(req) in app.js
            setSessionCookie(req, res, username);
            return next();
        }

        let msg;
        if (!req.headers.authorization && !username) {
            msg = 'No credentials provided';
        } else if (username) {
            msg = 'Admin credentials required';
        } else {
            msg = 'Invalid credentials, or user deactivated';
        }
        console.log('auth refused: ' + msg + ' (' + req.method + ' ' + req.originalUrl + ')');

        if (wantsHtml(req)) {
            if (username) {
                // logged in, but not as admin: a login loop would not help
                return sendMessagePage(res, 403, 'Accès refusé', 'Cette page est réservée au compte admin.',
                    '<h4 class="subtitle"><a class="link" href="/kptadmin">Mes quiz</a> &nbsp; <a class="link" href="/login?next=' +
                    encodeURIComponent(req.originalUrl) + '">Changer de compte</a></h4>');
            }
            return res.redirect(303, '/login?next=' + encodeURIComponent(req.originalUrl));
        }
        sendUnauthorized(req, res, adminOnly ? 'Admin Credentials' : 'Private Credentials', msg);
    };
}

module.exports = {
    ADMIN_USER,
    decodeCredentials,
    checkPassword,
    authenticate,
    getSessionUser,
    setSessionCookie,
    clearSessionCookie,
    wantsHtml,
    isSameOrigin,
    requireAuth,
    requireAdminAuth: requireAuth({ adminOnly: true }),
    requirePrivateAuth: requireAuth({ adminOnly: false })
};
