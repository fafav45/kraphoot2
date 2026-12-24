const Config = require('../config');
const Database = require('better-sqlite3');

/* requetes standard (creation) */

const kraphootGameTable = `CREATE TABLE IF NOT EXISTS kahootgames (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT DEFAULT NULL,
    active INTEGER NOT NULL DEFAULT TRUE,
    username TEXT);`;
  
    const kraphootQuestionTable = `CREATE TABLE IF NOT EXISTS kahootquestions (
    quizz_id INTEGER DEFAULT NULL,
    question_id INTEGER PRIMARY KEY,
    question TEXT NOT NULL,
    answer1 TEXT NOT NULL,
    answer2 TEXT NOT NULL,
    answer3 TEXT NOT NULL,
    answer4 TEXT NOT NULL,
    correct INTEGER NOT NULL,
    time INTEGER NOT NULL DEFAULT 10,
    points INTEGER NOT NULL DEFAULT 100,
    morepoints INTEGER NOT NULL DEFAULT true,
    active INTEGER NOT NULL DEFAULT true,
    ordre INTEGER NOT NULL DEFAULT 1
  )`;
  
  const kraphootScoreTable = `CREATE TABLE IF NOT EXISTS kahootscores (
    id INTEGER PRIMARY KEY,
    pseudo TEXT NOT NULL,
    quizz_id INTEGER NOT NULL,
    pin INTEGER DEFAULT NULL,
    host_id TEXT,
    score INTEGER NOT NULL,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
  )`;

  const kraphootUserTable = `CREATE TABLE IF NOT EXISTS kahootusers (
    username TEXT PRIMARY KEY,
    password TEXT NOT NULL,
    active INTEGER DEFAULT 1
  )`;


  /*
    run : { changes: 1, lastInsertRowid: 4 }
  */


/* -- ouverture / creation db -- */

const dbFile = Config.dbPath;
console.log('dbFile: ', dbFile);

const db = new Database(dbFile);
db.pragma('journal_mode = WAL');

function consoleError(text) {
    console.error(`\x1b[31m${text}\x1b[0m`);
};

/*
        Q U E S T I O N S
*/

console.log('start db');

console.log('game table creation');
db.exec(kraphootGameTable); // exec for tables creation
console.log('question table creation');
db.exec(kraphootQuestionTable);
console.log('score table creation');
db.exec(kraphootScoreTable);
console.log('users table creation');
db.exec(kraphootUserTable);


/*
    Helpers shared by every dbo.* function below (all callback-style, errors are logged and never thrown)
*/

// SELECT. method: 'all' (rows) or 'get' (one row). No row found: emptyValue is returned.
// On error the callback receives undefined.
function query(method, sql, params, noResultMsg, emptyValue, callback) {
    let result;
    try{
        result = db.prepare(sql)[method](...params);
        if(result == undefined) {
            console.log(noResultMsg);
            result = emptyValue;
        }
    } catch(err) {
        consoleError(err);
    } finally {
        callback(result);
    }
}

// one INSERT / UPDATE. Returns the info object { changes, lastInsertRowid }, with info.err on failure
function runWrite(sql, data, okLabel, info) {
    info = info || {};
    try{
        info = db.prepare(sql).run(data);
        // returns an info object describing any changes made. { changes: x, lastInsertRowid: y }
        console.log(okLabel, info);
    } catch(err) {
        info.err = err.name + ': ' + err.message;
        consoleError(err);
    }
    return info;
}

// INSERT of several rows (array of named objects): info.changes = number of rows inserted
function insertRows(sql, rows, okLabel, prepareRow) {
    const stmt = db.prepare(sql);
    let i=0;
    let info = {};
    rows.forEach((row) => {
        try{
            if (prepareRow) prepareRow(row);
            console.log(row);
            info = stmt.run(row);
            console.log(okLabel, info);
            i++;
        } catch(err) {
            info.err = err.name + ': ' + err.message;
            consoleError(err);
        }
    })
    info.changes = i;
    return info;
}

const INSERT_QUESTION_SQL = 'INSERT INTO `kahootquestions` (`quizz_id`, `question`, `answer1`, `answer2`, `answer3`, `answer4`, `correct`, `time`, `morepoints`, `points`, `ordre`) VALUES (:quizz_id, :question, :answer1, :answer2, :answer3, :answer4, :correct, :time, :morepoints, :points, :ordre) ;';

/*
        U S E R S
*/

exports.dbQueryUser = function(name, callback) {
    query('get', 'SELECT * FROM `kahootusers` WHERE username=? AND active=1;', [name], 'No result for user', undefined, callback);
}

exports.dbInsertUser = function(data, callback) { // data = objet nommé
    console.log('user creation: ' + data.username); // never log data.password (bcrypt hash)
    callback(runWrite('INSERT INTO `kahootusers` (`username`, `password`) VALUES (:username, :password) ;', data, 'user inserted: ', { changes: 0, lastInsertRowid: 0 }));
}

// the quizzes follow their author: kahootgames.username is renamed in the same transaction
// (info.changes = accounts renamed, info.quizzes = quizzes moved)
exports.updateDbUserName = function(data, callback) {
    console.log('updateDbUserName');
    let info = {};
    try {
        db.transaction((d) => {
            info = db.prepare('UPDATE `kahootusers` SET username=:newUserName WHERE username=:oldUserName ;').run(d);
            if (info.changes > 0) {
                info.quizzes = db.prepare('UPDATE `kahootgames` SET username=:newUserName WHERE username=:oldUserName ;').run(d).changes;
            }
        })(data);
        console.log('user updated: ', info);
    } catch(err) {
        info = {changes: 0, err: err.name + ': ' + err.message};
        consoleError(err);
    }
    callback(info);
}

exports.updateDbUserPassword = function(data, callback) {
    console.log('updateDbUserPassword');
    callback(runWrite('UPDATE `kahootusers` SET password=:password WHERE username=:username ;', data, 'user updated: '));
}

exports.updateDbUserActive = function(data, callback) {
    console.log('updateDbUserActive');
    callback(runWrite('UPDATE `kahootusers` SET active=:active WHERE username=:userName ;', data, 'user updated: '));
}

// never return the password hash (this list is sent to the browser by /api/users)
// quizCount: all the quizzes of the account, deleted ones included
exports.dblistUsers = function(callback) {
    console.log('dblistUsers');
    query('all', 'SELECT U.username, U.active, (SELECT COUNT(*) FROM `kahootgames` G WHERE G.username=U.username) AS quizCount FROM `kahootusers` U ORDER BY U.username ;', [], 'No result for users', [], callback);
}

/*
        Q U E S T I O N S
*/

exports.dbQueryActiveQuestions = function(quizz_id, callback) {
    console.log('dbQueryActiveQuestions ',quizz_id);
    query('all', 'SELECT * FROM `kahootquestions` WHERE quizz_id=? AND active=1 ORDER BY ordre, question_id;', [quizz_id], 'No result for questions with game id=' + quizz_id, [], callback);
}

exports.dbQueryAllQuestions = function(callback) {
    console.log('dbQueryAllQuestions');
    query('all', 'SELECT * FROM `kahootquestions` ORDER BY ordre, question_id;', [], 'No result for questions', [], callback);
}

// questions of the quizzes of one account (CSV export), same order as dbQueryAllQuestions
exports.dbQueryQuestionsOfUser = function(user, callback) {
    console.log('dbQueryQuestionsOfUser:', user);
    query('all', 'SELECT Q.* FROM `kahootquestions` Q join `kahootgames` G on G.`id`=Q.`quizz_id` WHERE G.`username`=? ORDER BY Q.`ordre`, Q.`question_id`;', [user], 'No result for questions of user', [], callback);
}

exports.dblistQuestions = function(callback) {
    console.log('dblistQuestions');
    query('all', 'SELECT * FROM `kahootquestions` ;', [], 'No result for questions', [], callback);
}

exports.dbInsertQuestion = function(data, callback) {
    console.log('dbInsertQuestion');
    console.log('questions creation');
    callback(insertRows(INSERT_QUESTION_SQL, data, 'question inserted: '));
}

exports.dbUpdateQuestion = function(data, callback) {
    console.log('dbUpdateQuestion');
    let i=0;
    let info = {};
    let stmt =  db.prepare('UPDATE `kahootquestions` SET question=:question ,answer1=:answer1, answer2=:answer2,answer3=:answer3,answer4=:answer4,correct=:correct,time=:time,points=:points,morepoints=:morepoints,active=:active,ordre=:ordre WHERE question_id=:question_id AND quizz_id=:quizz_id ;');

    // on recoit un objet et non un tableau !
    data.forEach((q) => {
        try{
            info = stmt.run(q);
            console.log('question updated: ', info);
            i++;
        } catch(err) {
            info.err = err.name + ': ' + err.message;
            consoleError(err);
        }
        info.changes = i;
        callback(info);
    });
}

/*
            G A M E S
*/

exports.dbQueryAllGames = function(callback) {
    console.log('dbQueryAllGames');
    query('all', 'SELECT * FROM `kahootgames` ;', [], 'No result for games', [], callback);
}

exports.dbQueryAllMyGames = function(user, callback) {
    console.log('dbQueryAllMyGames');
    query('all', 'SELECT * FROM `kahootgames` WHERE `username`=? ;', [user], 'No result for my games', [], callback);
}

// admin view of the quizzes of an account: active or not, with the number of (active) questions
exports.dbQueryGamesSummaryOfUser = function(user, callback) {
    console.log('dbQueryGamesSummaryOfUser:', user);
    query('all', 'SELECT G.id, G.name, G.description, G.active, (SELECT COUNT(*) FROM `kahootquestions` Q WHERE Q.quizz_id=G.id AND Q.active=1) AS questions FROM `kahootgames` G WHERE G.username=? ORDER BY G.id ;', [user], 'No result for games of user', [], callback);
}

exports.dbQueryAllActiveGames = function(callback) {
    console.log('dbQueryAllActiveGames');
    query('all', 'SELECT * FROM `kahootgames` WHERE `active`=1 ;', [], 'No result for games', [], callback);
}

exports.dbQueryAllActiveGamesOfUser = function(user, callback) {
    console.log('dbQueryAllActiveGamesOfUser');
    query('all', 'SELECT * FROM `kahootgames` WHERE `active`=1 AND username=? ;', [user], 'No result for games of user', [], callback);
}

// game not found: the callback receives [] (no "id" property)
exports.dbQueryGame = function(id, callback) {
    console.log('dbQueryGame ', id);
    query('get', 'SELECT * FROM `kahootgames` WHERE id=? ;', [id], 'No result for game', [], callback);
}

exports.dblistGames = function(callback) {
    console.log('dblistGames');
    query('all', 'SELECT * FROM `kahootgames` ;', [], 'No result for games', [], callback);
}

exports.dbInsertGame = function(data, author, callback) { // data = tableau d'objets (nommés)
    console.log('games creation');
    callback(insertRows('INSERT INTO `kahootgames` (`name`, `description`, `active`, `username`) VALUES (:name, :description, :active, :author) ;', data, 'game inserted: ', (game) => { game.author = author; }));
}

// "deletion" of a quiz: active=0 hides it, active=1 brings it back (questions and scores are kept)
exports.dbUpdateGameActive = function(data, callback) { // data = {id, active}
    console.log('dbUpdateGameActive');
    callback(runWrite('UPDATE `kahootgames` SET active=:active WHERE id=:id ;', data, 'game active updated: '));
}

exports.dbUpdateGame = function(data, callback) {
    console.log('dbUpdateGame');
    const info = runWrite('UPDATE kahootgames SET name=:name, description=:description WHERE id=:id ;', data, 'game updated: ');
    info.changes = info.err ? 0 : 1;
    callback(info);
}

/*
            GAME & QUESTIONS
*/

exports.dbInsertGameQuestions = function(quizz, callback) {
    console.log('dbInsertGameQuestions');
    let i=0;
    let gameId = 0;
    let info={};
    // start transaction
    const insertMany = db.transaction((quizz) => {
  
      console.log('transaction');
      
      let stmtg =  db.prepare('INSERT INTO `kahootgames` (`name`, `description`, `username`) VALUES (:name, :description, :username);'); 
      info = stmtg.run( {name: quizz.name, description:quizz.description, username: quizz.author} );
      gameId = info.lastInsertRowid;
      i++;
      
      console.log('game inserted: ', info);
  
      console.log("longueur questions: " + quizz.questions.length);
  
      const stmtq = db.prepare(INSERT_QUESTION_SQL);
      console.log('questions creation');
      
      
      quizz.questions.forEach((question) => {
        question.quizz_id = gameId;
        question.ordre = i * 10;
          info = stmtq.run(question); // run : no expected result
          // returns an info object describing any changes made. { changes: x, lastInsertRowid: y }
          console.log('question inserted: ', info);
          i++;
      })
  
    }); // fin transaction
  
    insertMany(quizz); // appel avec les données
    info.gameId = gameId;
    info.changes = i;
    callback(info);
  
}

/*
            S C O R E S
*/

exports.dbQueryScores = function(callback) {
    console.log('dbQueryScores');
    query('all', 'SELECT * FROM `kahootscores` ORDER BY timestamp DESC ;', [], 'No result for scores', [], callback);
}

exports.dbQueryScoresOfUser = function(author, callback) {
    console.log('dbQueryScoresOfUser:', author);
    query('all', 'SELECT S.* FROM `kahootgames` G join `kahootscores` S on G.`id`=S.`quizz_id` WHERE G.`username`=? ORDER BY S.`timestamp` DESC;', [author], 'No result for scores', [], callback);
}

exports.dbInsertScore = function(data, callback) { // data = tableau d'objets (nommés)
    console.log('scores creation');
    callback(insertRows('INSERT INTO `kahootscores` (`pseudo`, `quizz_id`, `score`, `pin`, `host_id`) VALUES (:pseudo, :quizz_id, :score, :pin, :host_id) ;', data, 'score inserted: '));
}

/* dbImportQuestions, same as dbInsertQuestion */

exports.dbTruncate = function() {
    console.log('truncate tables');
    db.exec('DELETE FROM `kahootscores` ;');
    db.exec('DELETE FROM `kahootgames`;');
    db.exec('DELETE FROM `kahootquestions`;');
    // sqlite_sequence table is never ever created unless you create a table with an AUTOINCREMENT column
    // db.exec("DELETE FROM SQLITE_SEQUENCE WHERE name='kahootscores';");
    // db.exec("DELETE FROM SQLITE_SEQUENCE WHERE name='kahootgames';");
    // db.exec("DELETE FROM SQLITE_SEQUENCE WHERE name='kahootquestions';");
}

exports.dbTest = function() {
    try{
        const truc = db.prepare('INSERT INTO `kahoottrucs` (`pseudo`,`id`) VALUES ("truc", 1) ;');
        truc.run();
    } catch(err) {
        consoleError(err.name + ': ' + err.message);
    }
}
