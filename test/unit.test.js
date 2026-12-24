const {test, describe, mock, afterEach} = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const helpers = require('./helpers');
helpers.setupEnv();
helpers.quiet();

const {isValidPassword, isValidUserName, isNonEmptyString, cleanForLog} = require('../server/validation');
const {games, players} = require('../server/state');
const {Players} = require('../server/utils/players');
const {newGamePin, scoreCalculation, updateRanksOnce, parseCorrectAnswers, correctAnswersToInt, checkFileExistsSync, ANSWER_GRACE_SECONDS} = require('../server/gameLogic');
const {displayMessagePage} = require('../server/httpHelpers');

afterEach(() => {
    mock.restoreAll();
    games.clear();
    players.clear();
});

describe('validation', () => {
    test('isValidPassword: non empty string of at most 72 bytes', () => {
        assert.equal(isValidPassword('secret'), true);
        assert.equal(isValidPassword('a'.repeat(72)), true);
        assert.equal(isValidPassword('a'.repeat(73)), false);
        assert.equal(isValidPassword('é'.repeat(37)), false); // 74 bytes
        assert.equal(isValidPassword(''), false);
        assert.equal(isValidPassword(null), false);
        assert.equal(isValidPassword(123456), false);
    });

    test('isValidUserName: no ":" (Basic auth), not blank, at most 64 characters', () => {
        assert.equal(isValidUserName('alice'), true);
        assert.equal(isValidUserName('a'.repeat(64)), true);
        assert.equal(isValidUserName('a'.repeat(65)), false);
        assert.equal(isValidUserName('   '), false);
        assert.equal(isValidUserName('a:b'), false);
        assert.equal(isValidUserName(undefined), false);
        assert.equal(isValidUserName({}), false);
    });

    test('isNonEmptyString respects the maximum length', () => {
        assert.equal(isNonEmptyString('abc', 3), true);
        assert.equal(isNonEmptyString('abcd', 3), false);
        assert.equal(isNonEmptyString('  ', 10), false);
        assert.equal(isNonEmptyString(5, 10), false);
    });

    test('cleanForLog strips control characters and limits the size', () => {
        assert.equal(cleanForLog('a\r\nb\x00c'), 'a  b c');
        assert.equal(cleanForLog('x'.repeat(500)).length, 200);
        assert.equal(cleanForLog(undefined), 'undefined');
    });
});

describe('scoreCalculation (bonus for a fast answer)', () => {
    test('is proportional to the remaining time and truncated', () => {
        assert.equal(scoreCalculation('x', 100, 10, 5), 50);
        assert.equal(scoreCalculation('x', 100, 10, 9), 90);
        assert.equal(scoreCalculation('x', 100, 3, 1), 33);
    });

    test('stays between 0 and the question points', () => {
        assert.equal(scoreCalculation('x', 100, 10, -3), 0);
        assert.equal(scoreCalculation('x', 100, 10, 25), 100);
        assert.equal(scoreCalculation('x', 100, 0, 5), 0);
    });
});

describe('LiveGames: the state of a game is changed through methods', () => {
    function newGame() {
        return games.addGame(12345, 'host1', false, 7, 3, 0, 1, false, 'bob', {});
    }

    test('getGameByPin accepts a number or a string', () => {
        const game = newGame();
        assert.equal(games.getGameByPin(12345), game);
        assert.equal(games.getGameByPin('12345'), game);
        assert.equal(games.getGameByPin(99999), undefined);
    });

    test('changeHost: the game follows its host, an unknown host changes nothing', () => {
        const game = newGame();
        assert.equal(games.changeHost('nobody', 'x'), undefined);
        assert.equal(games.changeHost('host1', 'host2'), game);
        assert.equal(games.getGame('host1'), undefined);
        assert.equal(games.getGame('host2'), game);
    });

    test('startGame, setQuestionLive, setQuestionClock', () => {
        const game = newGame();
        assert.equal(game.gameLive, false);
        games.startGame('host1');
        assert.equal(game.gameLive, true);
        games.setQuestionLive('host1', true);
        assert.equal(game.questionLive, true);
        games.setQuestionClock('host1', 20, 1000);
        assert.equal(game.questionStart, 1000);
        assert.equal(game.questionTime, 20);
        assert.equal(games.startGame('nobody'), undefined);
    });

    test('nextQuestion and countAnswer', () => {
        const game = newGame();
        assert.equal(games.countAnswer('host1'), 1);
        assert.equal(games.countAnswer('host1'), 2);
        assert.equal(games.countAnswer('nobody'), 0);
        games.setQuestionLive('host1', false);
        games.nextQuestion('host1');
        assert.equal(game.question, 2);
        assert.equal(game.playersAnswered, 0);
        assert.equal(game.questionLive, true);
    });
});

describe('Players: the state of a player is changed through methods', () => {
    function lobby() {
        const p = new Players();
        p.addPlayer('host', 'p1', 'A', 0, 12345, 0, {});
        p.addPlayer('host', 'p2', 'B', 0, 12345, 0, {});
        p.addPlayer('other', 'p3', 'C', 0, 54321, 0, {});
        return p;
    }

    test('changeHost moves the players of a game only', () => {
        const p = lobby();
        p.changeHost('host', 'host2');
        assert.equal(p.getPlayers('host').length, 0);
        assert.equal(p.getPlayers('host2').length, 2);
        assert.equal(p.getPlayers('other').length, 1);
    });

    test('changePlayerId, setAnswer, addScore', () => {
        const p = lobby();
        assert.equal(p.changePlayerId('nobody', 'x'), undefined);
        p.changePlayerId('p1', 'p1b');
        assert.equal(p.getPlayer('p1'), undefined);
        p.setAnswer('p1b', 3);
        assert.equal(p.getPlayer('p1b').answer, 3);
        assert.equal(p.addScore('p1b', 100), 100);
        assert.equal(p.addScore('p1b', 50), 150);
        assert.equal(p.addScore('nobody', 50), undefined);
    });

    test('resetAnswers only concerns the players of the game', () => {
        const p = lobby();
        ['p1', 'p2', 'p3'].forEach((id) => p.setAnswer(id, 2));
        p.resetAnswers('host');
        assert.deepEqual(['p1', 'p2', 'p3'].map((id) => p.getPlayer(id).answer), [0, 0, 2]);
    });

    test('removeGamePlayers removes the players of a game and returns them', () => {
        const p = lobby();
        assert.deepEqual(p.removeGamePlayers('host').map((x) => x.playerId), ['p1', 'p2']);
        assert.equal(p.players.length, 1);
        assert.deepEqual(p.removeGamePlayers('host'), []);
    });
});

describe('player ranking (rank / previousRank)', () => {
    function lobby(scores) {
        const p = new Players();
        scores.forEach((score, i) => p.addPlayer('host', 'id' + i, 'P' + i, score, 12345, 0, {}));
        return p;
    }

    test('a new player has no rank yet', () => {
        const [first] = lobby([0]).getPlayers('host');
        assert.equal(first.rank, null);
        assert.equal(first.previousRank, null);
    });

    test('ranks follow the score, ties share a place and the next one is not skipped (1, 2, 2, 3)', () => {
        const p = lobby([100, 300, 300, 200]);
        const sorted = p.updateRanks('host');
        assert.deepEqual(sorted.map((x) => x.score), [300, 300, 200, 100]);
        assert.deepEqual(sorted.map((x) => x.rank), [1, 1, 2, 3]);
        const q = lobby([500, 300, 300, 100]);
        assert.deepEqual(q.updateRanks('host').map((x) => x.rank), [1, 2, 2, 3]);
    });

    test('previousRank is the rank of the previous ranking', () => {
        const p = lobby([100, 50]);
        p.updateRanks('host');
        assert.deepEqual(p.getPlayers('host').map((x) => [x.rank, x.previousRank]), [[1, null], [2, null]]);
        p.getPlayers('host')[1].score = 200; // the second player overtakes the first
        p.updateRanks('host');
        assert.deepEqual(p.getPlayers('host').map((x) => [x.rank, x.previousRank]), [[2, 1], [1, 2]]);
    });

    test('only the players of the given game are ranked', () => {
        const p = lobby([10, 20]);
        p.addPlayer('other', 'idX', 'X', 999, 54321, 0, {});
        p.updateRanks('host');
        assert.equal(p.getPlayer('idX').rank, null);
    });

    test('updateRanksOnce ranks only once per question', () => {
        players.addPlayer('h', 'a', 'A', 100, 1, 0, {});
        players.addPlayer('h', 'b', 'B', 50, 1, 0, {});
        const game = games.addGame(12345, 'h', true, 1, 2, 0, 1, true, 'bob', {});
        updateRanksOnce(game);
        updateRanksOnce(game); // the question ended twice (all answered + host timer)
        assert.deepEqual(players.getPlayers('h').map((x) => [x.rank, x.previousRank]), [[1, null], [2, null]]);
        games.nextQuestion('h');
        updateRanksOnce(game);
        assert.deepEqual(players.getPlayers('h').map((x) => [x.rank, x.previousRank]), [[1, 1], [2, 2]]);
    });
});

describe('parseCorrectAnswers (one or several correct answers)', () => {
    test('a single answer', () => {
        assert.deepEqual(parseCorrectAnswers(2), [2]);
        assert.deepEqual(parseCorrectAnswers('4'), [4]);
    });

    test('several answers, as digits or separated by , ; or spaces', () => {
        assert.deepEqual(parseCorrectAnswers(13), [1, 3]);
        assert.deepEqual(parseCorrectAnswers('1,3'), [1, 3]);
        assert.deepEqual(parseCorrectAnswers('4 ; 2'), [2, 4]);
        assert.deepEqual(parseCorrectAnswers('3311'), [1, 3]); // duplicates removed
    });

    test('invalid values are refused', () => {
        for (const v of [undefined, null, '', 0, 5, 9, '1,5', 'a', '1,,', ',1', {}, -1, 1.5]) {
            assert.equal(parseCorrectAnswers(v), null, String(v));
        }
    });

    test('correctAnswersToInt gives the stored value', () => {
        assert.equal(correctAnswersToInt([1, 3]), 13);
        assert.equal(correctAnswersToInt([4]), 4);
    });
});

describe('newGamePin', () => {
    test('returns a 5 digits number', () => {
        const pin = newGamePin();
        assert.ok(Number.isInteger(pin) && pin >= 10000 && pin <= 99999);
    });

    test('skips a PIN already used by a running game', () => {
        games.addGame(12345, 'host1', false, 1, 1, 0, 1, false, 'bob', {});
        const values = [12345, 12345, 54321];
        mock.method(crypto, 'randomInt', () => values.shift());
        assert.equal(newGamePin(), 54321);
    });

    test('gives up (null) when no free PIN is found', () => {
        games.addGame(12345, 'host1', false, 1, 1, 0, 1, false, 'bob', {});
        mock.method(crypto, 'randomInt', () => 12345);
        assert.equal(newGamePin(), null);
    });
});

describe('misc helpers', () => {
    test('checkFileExistsSync', () => {
        assert.equal(checkFileExistsSync(__filename), true);
        assert.equal(checkFileExistsSync(__filename + '.nope'), false);
    });

    test('ANSWER_GRACE_SECONDS is a small positive delay', () => {
        assert.ok(ANSWER_GRACE_SECONDS > 0 && ANSWER_GRACE_SECONDS <= 5);
    });

    test('displayMessagePage contains the title and the message', () => {
        const html = displayMessagePage('My title', 'My message');
        assert.match(html, /<h3 id = "title" class="title">My title<\/h3>/);
        assert.match(html, /<p id="kptmsg">My message<\/p>/);
    });
});
