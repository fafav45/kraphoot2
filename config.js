const fs = require('fs');
const path = require('path');

// Minimal .env loader (no extra dependency): KEY=VALUE lines. Real environment variables win.
(function loadDotEnv() {
    const envFile = path.join(__dirname, '.env');
    if (!fs.existsSync(envFile)) return;
    fs.readFileSync(envFile, 'utf8').split(/\r?\n/).forEach((line) => {
        const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
        if (!m) return;
        let value = m[2];
        if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
        if (process.env[m[1]] === undefined) process.env[m[1]] = value;
    });
})();

var config = {};

config.pointsPerQuestion = 100;
config.bonusPerQuestion = 100;
config.kahootServerPort = Number(process.env.PORT) || 3000; // PORT is optional (Passenger ignores it)
config.kahootServer = "node"; //node=local, cpanel=ISP
config.logPath = process.env.KRAPHOOT_LOG_PATH || "/home/obamalou/kraphoot.log";
// SQLite file (KRAPHOOT_DB_PATH is only meant for the automated tests, which use a temporary database)
config.dbPath = process.env.KRAPHOOT_DB_PATH || path.join(__dirname, 'db', 'kraphoot.db');
// secret used to sign the session cookie shared by the HTTP auth and socket.io (see auth.js)
config.sessionSecret = process.env.KRAPHOOT_SESSION_SECRET || "";
// lifetime of the session cookie, renewed at every authenticated page load
config.sessionHours = Number(process.env.KRAPHOOT_SESSION_HOURS) > 0 ? Number(process.env.KRAPHOOT_SESSION_HOURS) : 12;

module.exports = config;
