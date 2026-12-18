const path = require('path');
const fs = require('fs');
const auth = require('../auth');
const privateMiddleware = auth.requirePrivateAuth;
const {privatePath, publicPath} = require('../paths');
const {games, players} = require('../state');
const {getAUthor} = require('../httpHelpers');

// HTML pages (private/ folder), session end, and read-only debug views of the live games
module.exports = function registerPageRoutes(app) {

    function redirectPage(author, thePath, theTemplate, response ) {
        console.log('redirectPage, author:', author);

        // definition du template
        app.set('views', thePath)

        // render of template avec the author
        response.render(theTemplate, { author: author});
    }

    app.get('/kptadmin', privateMiddleware, (req,res,next) => {
        console.log('/kptadmin');
        res.sendFile(path.join(privatePath, '/index.html'));
    });

    app.get('/create', privateMiddleware, (req,res,next) => {
        console.log('/create');
        // author, adminPath/PrivatePath, template, response
        redirectPage(getAUthor(req), privatePath, 'create', res );
    });


    app.get('/host', privateMiddleware, (req,res,next) => {
        console.log('/host');
        res.sendFile(path.join(privatePath, '/host.html'));
    });

    app.get('/host/game', privateMiddleware, (req,res,next) => {
        console.log('/host/game');
        res.sendFile(path.join(privatePath, '/host_game.html'));
    });

    app.get('/create/quiz-editor', privateMiddleware, (req,res,next) => {
        console.log('/create/quiz-editor');
        res.sendFile(path.join(privatePath, '/quiz-editor.html'));
    });

    app.get('/create/quiz-creator', privateMiddleware, (req,res,next) => {
        console.log('/create/quiz-creator');
        // author, adminPath/PrivatePath, template, response
        redirectPage(getAUthor(req), privatePath, 'quiz-creator', res );
    });

    app.get('/picture/upload', privateMiddleware, (req,res,next) => {
        console.log('/picture/upload');
        res.sendFile(path.join(privatePath, '/picture_upload.html'));
    });

    app.get('/games/import', privateMiddleware, (req,res,next) => {
        console.log('/games/import');
        res.sendFile(path.join(privatePath, '/games_import.html'));
    });

    // formulaire import des questions
    app.get('/questions/import', privateMiddleware, (req,res,next) => {
        console.log('/questions/import');
        res.sendFile(path.join(privatePath, '/questions_import.html'));
    });

    // the former public GET /inituser route is replaced by: node scripts/create-admin.js

    function logout(req, res) {
        console.log('/logout');
        auth.clearSessionCookie(res);
        res.set('WWW-Authenticate', 'Basic realm="Login required"');
        res.status(401).end('Logout');
    }
    app.get('/logout', logout);
    app.get('/out', logout); // old name of /logout (it used XMLHttpRequest, which does not exist in Node)

    app.get('/showgames', privateMiddleware, (req, response) => {
        console.log('/showgames');
        let truc = JSON.stringify(games, null, 2);
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        response.status(200).end(truc);
    });

    app.get('/showplayers', privateMiddleware, (req, response) => {
        console.log('/showplayers');
        let truc = JSON.stringify(players, null, 2);
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        response.status(200).end(truc);
    });

    // test
    app.get('/tst', function (req, res) {
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        fs.readFile(path.join(publicPath, 'tst.html'), 'utf8', function(err, text){
            res.send(text);
            return true;
        });
    });
};
