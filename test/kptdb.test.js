const {test, describe} = require('node:test');
const assert = require('node:assert/strict');
const helpers = require('./helpers');
const dir = helpers.setupEnv();
helpers.quiet();

const dbo = require('../server/kptdb');
const Config = require('../config');
const {question} = helpers;

// every dbo.* function is callback-style and synchronous (auth.js relies on it)
const call = (fn, ...args) => {
    let out;
    let calls = 0;
    fn(...args, (r) => { out = r; calls++; });
    assert.equal(calls, 1, 'the callback must be called exactly once');
    return out;
};

test('the tests use their own temporary database', () => {
    assert.ok(Config.dbPath.startsWith(dir));
    assert.ok(!/db[\\/]kraphoot\.db$/.test(Config.dbPath));
});

describe('users', () => {
    test('insert, query, duplicate', () => {
        assert.equal(call(dbo.dbQueryUser, 'nobody'), undefined);
        assert.equal(call(dbo.dbInsertUser, {username: 'bob', password: 'hash'}).changes, 1);
        const row = call(dbo.dbQueryUser, 'bob');
        assert.equal(row.username, 'bob');
        assert.equal(row.active, 1);
        const dup = call(dbo.dbInsertUser, {username: 'bob', password: 'hash'});
        assert.equal(dup.changes, 0);
        assert.match(dup.err, /UNIQUE/);
    });

    test('the list of users never contains the password hash', () => {
        const users = call(dbo.dblistUsers);
        assert.ok(users.length >= 1);
        users.forEach((u) => assert.deepEqual(Object.keys(u).sort(), ['active', 'quizCount', 'username']));
    });

    test('rename, change password, deactivate', () => {
        call(dbo.dbInsertUser, {username: 'carl', password: 'h1'});
        assert.equal(call(dbo.updateDbUserName, {oldUserName: 'carl', newUserName: 'carla'}).changes, 1);
        assert.equal(call(dbo.dbQueryUser, 'carl'), undefined);
        assert.equal(call(dbo.updateDbUserPassword, {username: 'carla', password: 'h2'}).changes, 1);
        assert.equal(call(dbo.dbQueryUser, 'carla').password, 'h2');
        assert.equal(call(dbo.updateDbUserActive, {userName: 'carla', active: 0}).changes, 1);
        assert.equal(call(dbo.dbQueryUser, 'carla'), undefined, 'a deactivated user is not returned');
    });

    test('renaming an account moves its quizzes to the new name', () => {
        call(dbo.dbInsertUser, {username: 'dora', password: 'h'});
        call(dbo.dbInsertGame, [{name: 'd1', description: '', active: 1}, {name: 'd2', description: '', active: 0}], 'dora');
        const info = call(dbo.updateDbUserName, {oldUserName: 'dora', newUserName: 'dorothy'});
        assert.equal(info.changes, 1);
        assert.equal(info.quizzes, 2, 'active and inactive quizzes both follow');
        assert.equal(call(dbo.dbQueryAllMyGames, 'dora').length, 0);
        assert.equal(call(dbo.dbQueryAllMyGames, 'dorothy').length, 2);
    });

    test('renaming to a name already taken, or an unknown account, changes nothing', () => {
        call(dbo.dbInsertUser, {username: 'eve', password: 'h'});
        call(dbo.dbInsertUser, {username: 'fred', password: 'h'});
        call(dbo.dbInsertGame, [{name: 'e1', description: '', active: 1}], 'eve');
        const taken = call(dbo.updateDbUserName, {oldUserName: 'eve', newUserName: 'fred'});
        assert.equal(taken.changes, 0);
        assert.match(taken.err, /UNIQUE/);
        assert.equal(call(dbo.dbQueryAllMyGames, 'eve').length, 1, 'the quizzes stay with the old name');
        assert.equal(call(dbo.dbQueryAllMyGames, 'fred').length, 0);

        const unknown = call(dbo.updateDbUserName, {oldUserName: 'ghost', newUserName: 'phantom'});
        assert.equal(unknown.changes, 0);
        assert.equal(unknown.err, undefined);
    });

    test('a missing parameter is reported in info.err, never thrown', () => {
        const info = call(dbo.updateDbUserName, {oldUserName: 'bob'});
        assert.match(info.err, /Missing named parameter/);
    });
});

describe('games and questions', () => {
    let quizId;

    test('dbInsertGameQuestions creates a game and its ordered questions in one transaction', () => {
        const info = call(dbo.dbInsertGameQuestions, {
            name: 'Quiz', description: 'desc', author: 'bob',
            questions: [question(1), question(2, {correct: 3})]
        });
        assert.ok(info.gameId > 0);
        quizId = info.gameId;
        const questions = call(dbo.dbQueryActiveQuestions, quizId);
        assert.equal(questions.length, 2);
        assert.deepEqual(questions.map((q) => q.ordre), [10, 20]);
        assert.equal(questions[1].correct, 3);
    });

    test('dbQueryGame: found, then not found', () => {
        assert.equal(call(dbo.dbQueryGame, quizId).username, 'bob');
        assert.equal(call(dbo.dbQueryGame, 99999).id, undefined);
    });

    test('games of a user', () => {
        assert.equal(call(dbo.dbQueryAllMyGames, 'bob').length, 1);
        assert.equal(call(dbo.dbQueryAllMyGames, 'nobody').length, 0);
        assert.equal(call(dbo.dbQueryAllActiveGamesOfUser, 'bob').length, 1);
        assert.ok(call(dbo.dbQueryAllActiveGames).length >= 1);
        assert.ok(call(dbo.dbQueryAllGames).length >= 1);
        assert.ok(call(dbo.dblistGames).length >= 1);
    });

    test('dbUpdateGame', () => {
        const info = call(dbo.dbUpdateGame, {id: quizId, name: 'Quiz 2', description: 'd2'});
        assert.equal(info.changes, 1);
        assert.equal(call(dbo.dbQueryGame, quizId).name, 'Quiz 2');
        const bad = call(dbo.dbUpdateGame, {id: quizId});
        assert.equal(bad.changes, 0);
        assert.ok(bad.err);
    });

    test('dbInsertGame (CSV import) counts the valid rows and reports the invalid ones', () => {
        const info = call(dbo.dbInsertGame, [
            {name: 'g1', description: 'd', active: 1},
            {name: 'g2', description: 'd', active: 1},
            {description: 'no name'}
        ], 'importer');
        assert.equal(info.changes, 2);
        assert.ok(info.err);
        assert.equal(call(dbo.dbQueryAllMyGames, 'importer').length, 2);
    });

    test('dbInsertQuestion and dbUpdateQuestion', () => {
        const added = call(dbo.dbInsertQuestion, [question(3, {quizz_id: quizId}), question(4, {quizz_id: quizId}), {question: 'invalid'}]);
        assert.equal(added.changes, 2);
        assert.ok(added.err);
        const all = call(dbo.dbQueryActiveQuestions, quizId);
        assert.equal(all.length, 4);
        assert.ok(call(dbo.dbQueryAllQuestions).length >= 4);
        assert.ok(call(dbo.dblistQuestions).length >= 4);

        const target = all[0];
        const upd = call(dbo.dbUpdateQuestion, [Object.assign({}, target, {question: 'changed', active: 1})]);
        assert.equal(upd.changes, 1);
        assert.equal(call(dbo.dbQueryActiveQuestions, quizId).find((q) => q.question_id === target.question_id).question, 'changed');
    });

    test('dbUpdateGameActive hides and brings back a quiz, without losing its questions', () => {
        const before = call(dbo.dbQueryActiveQuestions, quizId).length;
        assert.equal(call(dbo.dbUpdateGameActive, {id: quizId, active: 0}).changes, 1);
        assert.equal(call(dbo.dbQueryGame, quizId).active, 0);
        assert.ok(!call(dbo.dbQueryAllActiveGamesOfUser, 'bob').some((g) => g.id === quizId));
        assert.ok(call(dbo.dbQueryAllMyGames, 'bob').some((g) => g.id === quizId), 'the admin view still lists it');
        assert.equal(call(dbo.dbQueryActiveQuestions, quizId).length, before);

        assert.equal(call(dbo.dbUpdateGameActive, {id: quizId, active: 1}).changes, 1);
        assert.ok(call(dbo.dbQueryAllActiveGamesOfUser, 'bob').some((g) => g.id === quizId));
    });

    test('dbQueryGamesSummaryOfUser lists active and deleted quizzes with their number of active questions', () => {
        const list = call(dbo.dbQueryGamesSummaryOfUser, 'bob');
        const mine = list.find((g) => g.id === quizId);
        assert.deepEqual(Object.keys(mine).sort(), ['active', 'description', 'id', 'name', 'questions']);
        assert.equal(mine.questions, call(dbo.dbQueryActiveQuestions, quizId).length);
        call(dbo.dbUpdateGameActive, {id: quizId, active: 0});
        assert.equal(call(dbo.dbQueryGamesSummaryOfUser, 'bob').find((g) => g.id === quizId).active, 0);
        call(dbo.dbUpdateGameActive, {id: quizId, active: 1});
        assert.deepEqual(call(dbo.dbQueryGamesSummaryOfUser, 'nobody'), []);
    });

    test('dbUpdateGameActive: unknown quiz and missing parameter', () => {
        assert.equal(call(dbo.dbUpdateGameActive, {id: 424242, active: 0}).changes, 0);
        assert.ok(call(dbo.dbUpdateGameActive, {id: quizId}).err);
    });

    test('dbQueryQuestionsOfUser only returns the questions of the quizzes of the account', () => {
        const other = call(dbo.dbInsertGameQuestions, {name: 'Other', description: '', author: 'zoe', questions: [question(1)]});
        const mine = call(dbo.dbQueryQuestionsOfUser, 'bob');
        assert.ok(mine.length >= 4);
        assert.ok(mine.every((q) => q.quizz_id === quizId));
        const zoe = call(dbo.dbQueryQuestionsOfUser, 'zoe');
        assert.equal(zoe.length, 1);
        assert.equal(zoe[0].quizz_id, other.gameId);
        assert.deepEqual(call(dbo.dbQueryQuestionsOfUser, 'nobody'), []);
        const orders = mine.map((q) => q.ordre);
        assert.deepEqual(orders, orders.slice().sort((a, b) => a - b));
    });

    test('a deactivated question is not returned by dbQueryActiveQuestions', () => {
        const target = call(dbo.dbQueryActiveQuestions, quizId)[0];
        call(dbo.dbUpdateQuestion, [Object.assign({}, target, {active: 0})]);
        assert.equal(call(dbo.dbQueryActiveQuestions, quizId).length, 3);
    });

    test('no question for an unknown game: empty array', () => {
        assert.deepEqual(call(dbo.dbQueryActiveQuestions, 424242), []);
    });
});

describe('scores', () => {
    test('insert, list, list of the author of the game', () => {
        const game = call(dbo.dbQueryAllMyGames, 'bob')[0];
        const info = call(dbo.dbInsertScore, [
            {pseudo: 'p1', quizz_id: game.id, score: 120, pin: 12345, host_id: 'h'},
            {pseudo: 'p2', quizz_id: game.id, score: 80, pin: 12345, host_id: 'h'},
            {pseudo: 'invalid'}
        ]);
        assert.equal(info.changes, 2);
        assert.ok(info.err);
        assert.equal(call(dbo.dbQueryScores).length, 2);
        assert.equal(call(dbo.dbQueryScoresOfUser, 'bob').length, 2);
        assert.equal(call(dbo.dbQueryScoresOfUser, 'nobody').length, 0);
    });

    test('dbTruncate empties scores, games and questions but keeps the users', () => {
        dbo.dbTruncate();
        assert.equal(call(dbo.dbQueryScores).length, 0);
        assert.equal(call(dbo.dbQueryAllGames).length, 0);
        assert.equal(call(dbo.dbQueryAllQuestions).length, 0);
        assert.ok(call(dbo.dblistUsers).length >= 1);
    });
});
