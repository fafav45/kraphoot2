const {Parser} = require('@json2csv/plainjs');
const dbo = require('../kptdb');
const {requirePrivateAuth: privateMiddleware, ADMIN_USER} = require('../auth');
const {getAUthor} = require('../httpHelpers');

// CSV text of the rows (separator ";"); no row gives an empty CSV
function toCsv(rows) {
    const results = JSON.parse(JSON.stringify(rows || []));
    if (results.length === 0) return '';
    return new Parser({delimiter: ";"}).parse(results);
}

function sendCsv(response, filename, rows) {
    let csv = '';
    try {
        csv = toCsv(rows);
    } catch (e) {
        console.log('no results');
    }
    response.setHeader("Content-Type", "text/csv; charset=utf-8");
    response.setHeader("Content-Disposition", "attachment; filename=" + filename);
    response.status(200).end(csv);
}

const isAdmin = (req) => getAUthor(req) === ADMIN_USER;

// CSV exports (separator ";")
// The global URLs return everything to admin, and only the data of his own quizzes to any other account.
module.exports = function registerExportRoutes(app) {

    // GET scores
    app.get('/scores/export', privateMiddleware, (req, response) => {
        console.log('/scores/export');
        const send = (result) => sendCsv(response, 'scores.csv', result);
        if (isAdmin(req)) dbo.dbQueryScores(send);
        else dbo.dbQueryScoresOfUser(getAUthor(req), send);
    });

    app.get('/scores/export/me', privateMiddleware, (req, response) => {
        console.log('/scores/export/me');
        dbo.dbQueryScoresOfUser(getAUthor(req), (result) => sendCsv(response, 'myScores.csv', result));
    });

    // GET questions
    app.get('/questions/export', privateMiddleware,  (req, response) => {
        console.log('/questions/export');
        const send = (result) => sendCsv(response, 'questions.csv', result);
        if (isAdmin(req)) dbo.dbQueryAllQuestions(send);
        else dbo.dbQueryQuestionsOfUser(getAUthor(req), send);
    });

    app.get('/questions/export/me', privateMiddleware, (req, response) => {
        console.log('/questions/export/me');
        dbo.dbQueryQuestionsOfUser(getAUthor(req), (result) => sendCsv(response, 'myQuestions.csv', result));
    });

    // GET games
    app.get('/games/export', privateMiddleware, (req, response) => {
        console.log('/games/export');
        const send = (result) => sendCsv(response, 'games.csv', result);
        if (isAdmin(req)) dbo.dbQueryAllGames(send);
        else dbo.dbQueryAllMyGames(getAUthor(req), send);
    });

    app.get('/games/export/me', privateMiddleware, (req, response) => {
        console.log('/games/export/me');
        dbo.dbQueryAllMyGames(getAUthor(req), (result) => sendCsv(response, 'games.csv', result));
    });
};
