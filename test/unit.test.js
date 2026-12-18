const {test, describe, mock, afterEach} = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const helpers = require('./helpers');
helpers.setupEnv();
helpers.quiet();

const {isValidPassword, isValidUserName, isNonEmptyString, cleanForLog} = require('../server/validation');
const {games} = require('../server/state');
const {newGamePin, scoreCalculation, checkFileExistsSync, ANSWER_GRACE_SECONDS} = require('../server/gameLogic');
const {displayMessagePage} = require('../server/httpHelpers');

afterEach(() => {
    mock.restoreAll();
    games.games = [];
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
