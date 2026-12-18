const path = require('path');
const fs = require('fs');
const formidable = require('formidable');
const auth = require('../auth');
const dbo = require('../kptdb');
const Config = require('../../config');
const adminMiddleware = auth.requireAdminAuth;
const {adminPath, privatePath} = require('../paths');
const {isValidPassword, isValidUserName} = require('../validation');
const {hashPassword, createUserAdmin} = require('../users');
const {requireFetchHeader, jsonBody, sendJson, displayMessagePage} = require('../httpHelpers');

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

    app.get('/editUsers', adminMiddleware, (req,res) => {
        console.log('/editUsers');
        res.sendFile(path.join(adminPath, '/editUsers.html')); // mis à jour par editUsers.js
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
