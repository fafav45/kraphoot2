// Shared helpers of the automated tests. Each test file runs in its own process (node --test),
// with its own temporary SQLite database: db/kraphoot.db is never opened by the tests.
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');

// must be called BEFORE requiring config.js / kptdb.js / app.js
function setupEnv() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kraphoot-test-'));
    process.env.KRAPHOOT_DB_PATH = path.join(dir, 'test.db');
    process.env.KRAPHOOT_SESSION_SECRET = 'test-secret';
    process.env.KRAPHOOT_LOG_PATH = path.join(dir, 'test.log');
    process.env.KRAPHOOT_PICTURE_PATH = path.join(dir, 'pictures');
    // the process is killed by node --test at the end: remove the temporary database on exit
    process.on('exit', () => {
        try { fs.rmSync(dir, {recursive: true, force: true}); } catch (e) { /* best effort */ }
    });
    return dir;
}

// the application logs a lot (console.log is its tracing convention): keep the test output readable
function quiet() {
    console.log = () => {};
    console.warn = () => {};
    console.error = () => {};
}

function freePort() {
    return new Promise((resolve, reject) => {
        const srv = net.createServer();
        srv.on('error', reject);
        srv.listen(0, '127.0.0.1', () => {
            const {port} = srv.address();
            srv.close(() => resolve(port));
        });
    });
}

// questions as expected by dbo.dbInsertGameQuestions / dbInsertQuestion
function question(n, extra) {
    return Object.assign({
        question: 'question ' + n, answer1: 'a1', answer2: 'a2', answer3: 'a3', answer4: 'a4',
        correct: 1, time: 10, morepoints: 0, points: 100, ordre: n
    }, extra);
}

module.exports = {setupEnv, quiet, freePort, question};
