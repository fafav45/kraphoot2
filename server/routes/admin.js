const path = require('path');
const fs = require('fs');
const formidable = require('formidable');
const auth = require('../auth');
const dbo = require('../kptdb');
const Config = require('../../config');
const adminMiddleware = auth.requireAdminAuth;
const {adminPath, privatePath} = require('../paths');
const {isValidPassword, isValidUserName, cleanForLog} = require('../validation');
const {hashPassword, createUserAdmin} = require('../users');
const {requireFetchHeader, jsonBody, sendJson, displayMessagePage, getAUthor} = require('../httpHelpers');

// /api/log: at most the last 500 lines, read from the last 256 KB of the file
const LOG_DEFAULT_LINES = 200;
const LOG_MAX_LINES = 500;
const LOG_MAX_BYTES = 256 * 1024;

// admin pages, user administration API, log file, destructive actions
module.exports = function registerAdminRoutes(app) {

    app.get('/admin', adminMiddleware, (req,res) => {
        console.log('/admin');
        res.sendFile(path.join(adminPath, '/index.html'));
    });

    app.post('/api/updateDbUserName', adminMiddleware, requireFetchHeader, jsonBody, (req,res) => {
        console.log('/api/updateDbUserName (POST)');

        const body = req.body || {};
        if (!isValidUserName(body.oldUserName) || !isValidUserName(body.newUserName)) {
            return sendJson(res, 400, {changes: 0, err: 'Invalid username'});
        }
        // 'admin' is the only account allowed on the admin pages (see auth.js)
        if (body.oldUserName === auth.ADMIN_USER) {
            return sendJson(res, 400, {changes: 0, err: 'The admin account can not be renamed'});
        }

        dbo.updateDbUserName({oldUserName: body.oldUserName, newUserName: body.newUserName.trim()}, function(result) {
            sendJson(res, 200, result);
        });
    });

    app.post('/api/updateUserPassword', adminMiddleware, requireFetchHeader, jsonBody, (req,res) => {
        console.log('/api/updateUserPassword (POST)');

        // the password is sent in clear (HTTPS) and hashed here, never on the client
        const body = req.body || {};
        if (!isValidUserName(body.username) || !isValidPassword(body.password)) {
            return sendJson(res, 400, {changes: 0, err: 'Invalid username or password'});
        }

        hashPassword(body.password, function(err, hash) {
            if (err) {
                console.error('bcrypt error:', err.message);
                return sendJson(res, 500, {changes: 0, err: 'Password hash error'});
            }
            dbo.updateDbUserPassword({username: body.username, password: hash}, function(result) {
                sendJson(res, 200, result);
            });
        });
    });

    app.post('/api/updateUserActive', adminMiddleware, requireFetchHeader, jsonBody, (req,res) => {
        console.log('/api/updateUserActive (POST)');

        const body = req.body || {};
        if (!isValidUserName(body.userName)) {
            return sendJson(res, 400, {changes: 0, err: 'Invalid username'});
        }
        const active = Number(body.active) ? 1 : 0;
        if (body.userName === auth.ADMIN_USER && active === 0) {
            return sendJson(res, 400, {changes: 0, err: 'The admin account can not be deactivated'});
        }

        dbo.updateDbUserActive({userName: body.userName, active: active}, function(result) {
            sendJson(res, 200, result);
        });
    });

    // old user edition page, now a section of /admin (old links and bookmarks keep working)
    app.get('/editUsers', adminMiddleware, (req,res) => {
        console.log('/editUsers');
        res.redirect('/admin');
    });

    app.get('/user/create', adminMiddleware, (req,res,next) => {
        console.log('/user/create');
        res.sendFile(path.join(privatePath, '/user_create.html'));
    });

    app.get('/api/users', adminMiddleware, (req, res) => {
        console.log('/api/users');
        dbo.dblistUsers(function(result) {
            const toto = JSON.stringify(result, null, 2);
            res.setHeader("Content-Type", "application/json; charset=utf-8");
            res.status(200).end(toto);
        });
    });

    // quizzes of one account, deleted ones included (the admin page can bring them back)
    app.get('/api/users/:username/games', adminMiddleware, (req, res) => {
        console.log('/api/users/:username/games');
        const username = req.params.username;
        if (!isValidUserName(username)) {
            return sendJson(res, 400, {err: 'Invalid username'});
        }
        dbo.dbQueryGamesSummaryOfUser(username, function(result) {
            sendJson(res, 200, result || []);
        });
    });

    // delete (active=0) or bring back (active=1) a quiz of any account; questions and scores are never touched
    app.post('/api/updateGameActive', adminMiddleware, requireFetchHeader, jsonBody, (req, res) => {
        console.log('/api/updateGameActive (POST)');

        const body = req.body || {};
        if (!Number.isInteger(body.id) || body.id <= 0 || (body.active !== 0 && body.active !== 1)) {
            return sendJson(res, 400, {changes: 0, err: 'Invalid quiz or state'});
        }
        let quiz = null;
        dbo.dbQueryGame(body.id, (row) => { if (row && row.id !== undefined) quiz = row; });
        if (!quiz) {
            return sendJson(res, 404, {changes: 0, err: 'Quiz not found'});
        }
        dbo.dbUpdateGameActive({id: quiz.id, active: body.active}, function(result) {
            if (!result.err) {
                console.log('admin ' + getAUthor(req) + ': quiz ' + quiz.id + ' of ' + cleanForLog(quiz.username) +
                    (body.active ? ' brought back' : ' deleted'));
            }
            sendJson(res, 200, result);
        });
    });

    app.get('/api/games', adminMiddleware,(req, res) => {
        console.log('/api/games');
        dbo.dblistGames(function(result) {
            const toto = JSON.stringify(result, null, 2);
            res.setHeader("Content-Type", "application/json; charset=utf-8");
            res.status(200).end(toto);
        });
    });

    app.get('/api/questions', adminMiddleware, (req, res) => {
        console.log('/api/questions');
        dbo.dblistQuestions(function(result) {
            const toto = JSON.stringify(result, null, 2);
            res.setHeader("Content-Type", "application/json; charset=utf-8");
            res.status(200).end(toto);
        });
    });

    app.get('/log', adminMiddleware, (req, res) => {
        console.log('/log');
        console.log('send ' + Config.logPath);
        if (fs.existsSync(Config.logPath)) {
            res.sendFile(Config.logPath);
        } else {
            res.setHeader("Content-Type", "text/html; charset=utf-8");
            res.status(400).end(displayMessagePage('Error', Config.logPath + ' does not exist' ));
        }
    });

    // last lines of the log, for the admin page: only the end of the file is read, never the whole file
    app.get('/api/log', adminMiddleware, (req, res) => {
        console.log('/api/log');
        let fd;
        try {
            fd = fs.openSync(Config.logPath, 'r');
        } catch (err) {
            return sendJson(res, 400, {ok: false, message: 'The log file does not exist'});
        }
        try {
            const wanted = Math.min(Math.max(parseInt(req.query.lines, 10) || LOG_DEFAULT_LINES, 1), LOG_MAX_LINES);
            const size = fs.fstatSync(fd).size;
            const start = Math.max(0, size - LOG_MAX_BYTES);
            const buffer = Buffer.alloc(size - start);
            fs.readSync(fd, buffer, 0, buffer.length, start);
            let lines = buffer.toString('utf8').split(/\r?\n/);
            if (start > 0) lines.shift(); // the first line is probably cut
            if (lines.length && lines[lines.length - 1] === '') lines.pop();
            const truncated = start > 0 || lines.length > wanted;
            sendJson(res, 200, {ok: true, truncated: truncated, size: size, lines: lines.slice(-wanted)});
        } catch (err) {
            console.error('log read error:', err.message);
            sendJson(res, 500, {ok: false, message: 'Log read failed, see server log'});
        } finally {
            fs.closeSync(fd);
        }
    });

    // destructive: POST only (a GET can be triggered by any <img src=...>), see admin/index.html
    app.post('/initlog', adminMiddleware, requireFetchHeader, (req, res) => {
        console.log('initlog ' + Config.logPath);

        fs.unlink(Config.logPath, (err) => {
            if (err) {
                console.error("Error Deleting Log File");
                sendJson(res, 400, {ok: false, message: 'Error Deleting Log File'});
            } else {
                sendJson(res, 200, {ok: true, message: 'Log file deleted successfully'});
            }
        });
    });

    // destructive: POST only (a GET can be triggered by any <img src=...>), see admin/index.html
    app.post('/truncate', adminMiddleware, requireFetchHeader, (req, res) => {
        try {
            dbo.dbTruncate();
            sendJson(res, 200, {ok: true, message: 'All tables (scores, games, questions) have been emptied'});
        } catch (err) {
            console.error('truncate error:', err.message);
            sendJson(res, 500, {ok: false, message: 'Truncate failed, see server log'});
        }
    });

    // user creation
    app.post('/userCreateAction', adminMiddleware, (req, res) => {
        console.log('/userCreateAction');

        let form = new formidable.IncomingForm();
        //console.log(form);

        // Parsing
        form.parse(req, async (err, fields, files) => {
            if (err || !fields.username || !fields.password) {
                res.setHeader("Content-Type", "text/html; charset=utf-8");
                return res.status(400).end(displayMessagePage('Error', 'Invalid form' ));
            }

            createUserAdmin(fields.username[0], fields.password[0], (result) => {
                if(result.changes == 1) {
                    res.setHeader("Content-Type", "text/html; charset=utf-8");
                    res.status(200).end(displayMessagePage('Success', 'User inserted...' ));
                } else {
                    res.setHeader("Content-Type", "text/html; charset=utf-8");
                    res.status(400).end(displayMessagePage('Error', result.err ));
                }
            });

        });

    });
};
