const {Parser} = require('@json2csv/plainjs');
const dbo = require('../kptdb');
const {requirePrivateAuth: privateMiddleware} = require('../auth');
const {getAUthor} = require('../httpHelpers');

// CSV exports (separator ";")
module.exports = function registerExportRoutes(app) {

    // GET scores
    app.get('/scores/export', privateMiddleware, (req, response) => {
        console.log('/scores/export');

        dbo.dbQueryScores(function(result) {
            const opts = {delimiter: ";"};
            let results=JSON.parse(JSON.stringify(result));
            const parser = new Parser(opts);
            const csv = parser.parse(results);

            response.setHeader("Content-Type", "text/csv; charset=utf-8");
            response.setHeader("Content-Disposition", "attachment; filename=scores.csv");
            response.status(200).end(csv);
        });

    });

    app.get('/scores/export/me', privateMiddleware, (req, response) => {
        console.log('/scores/export/me');

        dbo.dbQueryScoresOfUser( getAUthor(req), function(result) {
            const opts = {delimiter: ";"};
            let results=[];
            let csv = null;
            try{
            results=JSON.parse(JSON.stringify(result));
            const parser = new Parser(opts);
            csv = parser.parse(results);
            } catch(e) {
                console.log('no results');
            }

            response.setHeader("Content-Type", "text/csv; charset=utf-8");
            response.setHeader("Content-Disposition", "attachment; filename=myScores.csv");
            response.status(200).end(csv);
        });

    });

    // GET questions
    app.get('/questions/export', privateMiddleware,  (req, response) => {
        console.log('/questions/export');

        dbo.dbQueryAllQuestions(function(result) {
            const opts = {delimiter: ";"};
            let results=JSON.parse(JSON.stringify(result));
            const parser = new Parser(opts);
            const csv = parser.parse(results);

            response.setHeader("Content-Type", "text/csv; charset=utf-8");
            response.setHeader("Content-Disposition", "attachment; filename=questions.csv");
            response.status(200).end(csv);
        });
    });

    // GET games
    // et que les questions du user courant ? (celui de la requete)
    app.get('/games/export', privateMiddleware, (req, response) => {
        console.log('/games/export');

        dbo.dbQueryAllGames(function(result) {
            const opts = {delimiter: ";"};
            let results=JSON.parse(JSON.stringify(result));

            const parser = new Parser(opts);
            const csv = parser.parse(results);

            response.setHeader("Content-Type", "text/csv; charset=utf-8");
            response.setHeader("Content-Disposition", "attachment; filename=games.csv");
            response.status(200).end(csv);
        });
    });

    app.get('/games/export/me', privateMiddleware, (req, response) => {
        console.log('/games/export/me', getAUthor(req));


        dbo.dbQueryAllMyGames(getAUthor(req), function(result) {
            const opts = {delimiter: ";"};
            let results=JSON.parse(JSON.stringify(result));

            const parser = new Parser(opts);
            const csv = parser.parse(results);

            response.setHeader("Content-Type", "text/csv; charset=utf-8");
            response.setHeader("Content-Disposition", "attachment; filename=games.csv");
            response.status(200).end(csv);
        });
    });
};
