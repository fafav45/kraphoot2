// Integration tests: the real app (app.js) listens on a free port, with a temporary database.
// HTTP requests use node:http, sockets use socket.io-client 2.x (same version as the server).
const {test, describe, before, after} = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const bcrypt = require('bcrypt');
const ioClient = require('socket.io-client');
const helpers = require('./helpers');

helpers.setupEnv();
helpers.quiet();

let port;
let app, server, io;
let dbo, games, players;
const clients = [];

const basic = (user, pass) => 'Basic ' + Buffer.from(user + ':' + pass).toString('base64');

function request(method, path, {headers = {}, body} = {}) {
    return new Promise((resolve, reject) => {
        const req = http.request({host: '127.0.0.1', port, method, path, headers}, (res) => {
            const chunks = [];
            res.on('data', (c) => chunks.push(c));
            res.on('end', () => resolve({status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8')}));
        });
        req.on('error', reject);
        if (body !== undefined) req.write(body);
        req.end();
    });
}

const postJson = (path, data, headers = {}) => request('POST', path, {
    headers: Object.assign({'Content-Type': 'application/json', 'X-Requested-With': 'fetch'}, headers),
    body: JSON.stringify(data)
});

// the session cookie set by a protected page (this is how socket.io knows who is connected)
async function login(user, pass) {
    const res = await request('GET', '/kptadmin', {headers: {Authorization: basic(user, pass)}});
    assert.equal(res.status, 200, 'login of ' + user);
    return res.headers['set-cookie'][0].split(';')[0];
}

function connect(cookie, extra = {}) {
    const socket = ioClient('http://127.0.0.1:' + port, Object.assign({
        forceNew: true,
        reconnection: false,
        transports: ['websocket'],
        forceNode: true, // Node 22+ has a global WebSocket that engine.io-client would use, and which ignores extraHeaders
        extraHeaders: cookie ? {cookie} : {}
    }, extra));
    clients.push(socket);
    return new Promise((resolve, reject) => {
        socket.on('connect', () => resolve(socket));
        socket.on('connect_error', reject);
        socket.on('error', reject);
        setTimeout(() => reject(new Error('socket connection timeout')), 4000);
    });
}

const waitFor = (socket, event, ms = 3000) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout waiting for "' + event + '"')), ms);
    socket.once(event, (...args) => { clearTimeout(timer); resolve(args.length > 1 ? args : args[0]); });
});

// true if the event is NOT received during ms
const stays = (socket, event, ms = 300) => new Promise((resolve) => {
    let got = false;
    const handler = () => { got = true; };
    socket.on(event, handler);
    setTimeout(() => { socket.off(event, handler); resolve(!got); }, ms);
});

const ask = (socket, event, ...args) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('no acknowledgement for "' + event + '"')), 3000);
    socket.emit(event, ...args, (answer) => { clearTimeout(timer); resolve(answer); });
});

const addUser = (username, password) => new Promise((resolve) => {
    dbo.dbInsertUser({username, password: bcrypt.hashSync(password, 4)}, resolve);
});

before(async () => {
    port = await helpers.freePort();
    process.env.PORT = String(port);
    ({app, server, io} = require('../app'));
    dbo = require('../server/kptdb');
    ({games, players} = require('../server/state'));
    await new Promise((resolve) => (server.listening ? resolve() : server.once('listening', resolve)));
    await addUser('admin', 'adminpw');
    await addUser('alice', 'alicepw');
    await addUser('bob', 'bobpw');
});

after(async () => {
    clients.forEach((c) => c.close());
    await new Promise((resolve) => io.close(resolve));
});

describe('HTTP authentication', () => {
    test('the entry point exports the express app', () => {
        assert.equal(typeof app.use, 'function');
    });

    test('public static files need no login', async () => {
        const res = await request('GET', '/css/common.css');
        assert.equal(res.status, 200);
    });

    test('private pages refuse missing, malformed and wrong credentials', async () => {
        assert.equal((await request('GET', '/host')).status, 401);
        assert.equal((await request('GET', '/host', {headers: {Authorization: basic('alice', 'wrong')}})).status, 401);
        assert.equal((await request('GET', '/host', {headers: {Authorization: basic('nobody', 'x')}})).status, 401);
        assert.equal((await request('GET', '/host', {headers: {Authorization: 'Basic !!!'}})).status, 401);
        const res = await request('GET', '/host');
        assert.match(res.headers['www-authenticate'], /^Basic/);
    });

    test('a valid login serves the page and sets an HttpOnly session cookie', async () => {
        const res = await request('GET', '/host', {headers: {Authorization: basic('alice', 'alicepw')}});
        assert.equal(res.status, 200);
        assert.match(res.headers['set-cookie'][0], /^kpt_session=.+; .*HttpOnly/i);
    });

    test('a user whose password contains ":" can log in', async () => {
        await addUser('colon', 'pa:ss:word');
        const res = await request('GET', '/host', {headers: {Authorization: basic('colon', 'pa:ss:word')}});
        assert.equal(res.status, 200);
    });

    test('admin pages are refused to a normal user, accepted for admin', async () => {
        assert.equal((await request('GET', '/admin', {headers: {Authorization: basic('alice', 'alicepw')}})).status, 401);
        assert.equal((await request('GET', '/admin', {headers: {Authorization: basic('admin', 'adminpw')}})).status, 200);
        assert.equal((await request('GET', '/api/users', {headers: {Authorization: basic('alice', 'alicepw')}})).status, 401);
    });

    test('/logout clears the cookie and asks for new credentials', async () => {
        const res = await request('GET', '/logout');
        assert.equal(res.status, 401);
        assert.match(res.headers['set-cookie'][0], /kpt_session=;/);
    });

    test('the pug pages are rendered with the logged-in user', async () => {
        const res = await request('GET', '/create', {headers: {Authorization: basic('alice', 'alicepw')}});
        assert.equal(res.status, 200);
        assert.match(res.headers['content-type'], /html/);
    });
});

describe('admin API and CSRF protection', () => {
    const admin = {Authorization: basic('admin', 'adminpw')};

    test('/api/users lists the users without their password hash', async () => {
        const res = await request('GET', '/api/users', {headers: admin});
        assert.equal(res.status, 200);
        const users = JSON.parse(res.body);
        assert.ok(users.some((u) => u.username === 'alice'));
        assert.ok(users.every((u) => !('password' in u)));
        assert.ok(!res.body.includes('$2'));
    });

    test('destructive routes are POST only', async () => {
        assert.equal((await request('GET', '/truncate', {headers: admin})).status, 404);
        assert.equal((await request('GET', '/initlog', {headers: admin})).status, 404);
    });

    test('a POST from another site is refused, even with valid credentials', async () => {
        const res = await postJson('/truncate', {}, Object.assign({Origin: 'http://evil.example'}, admin));
        assert.equal(res.status, 403);
    });

    test('POST /truncate needs admin and the X-Requested-With header', async () => {
        const noHeader = await request('POST', '/truncate', {headers: admin});
        assert.equal(noHeader.status, 400);
        const notAdmin = await postJson('/truncate', {}, {Authorization: basic('alice', 'alicepw')});
        assert.equal(notAdmin.status, 401);
        const ok = await postJson('/truncate', {}, admin);
        assert.equal(ok.status, 200);
        assert.equal(JSON.parse(ok.body).ok, true);
    });

    test('POST /initlog reports an error when there is no log file', async () => {
        const res = await postJson('/initlog', {}, admin);
        assert.equal(res.status, 400);
    });

    test('change a password: the new one works, the old one does not', async () => {
        await addUser('dave', 'oldpw');
        const res = await postJson('/api/updateUserPassword', {username: 'dave', password: 'newpw'}, admin);
        assert.equal(JSON.parse(res.body).changes, 1);
        assert.equal((await request('GET', '/host', {headers: {Authorization: basic('dave', 'oldpw')}})).status, 401);
        assert.equal((await request('GET', '/host', {headers: {Authorization: basic('dave', 'newpw')}})).status, 200);
    });

    test('the password is validated (empty, too long)', async () => {
        assert.equal((await postJson('/api/updateUserPassword', {username: 'dave', password: ''}, admin)).status, 400);
        assert.equal((await postJson('/api/updateUserPassword', {username: 'dave', password: 'x'.repeat(73)}, admin)).status, 400);
        assert.equal((await postJson('/api/updateUserPassword', {username: 'a:b', password: 'x'}, admin)).status, 400);
    });

    test('deactivated users can no longer log in, and can be reactivated', async () => {
        await addUser('erin', 'erinpw');
        await postJson('/api/updateUserActive', {userName: 'erin', active: 0}, admin);
        assert.equal((await request('GET', '/host', {headers: {Authorization: basic('erin', 'erinpw')}})).status, 401);
        await postJson('/api/updateUserActive', {userName: 'erin', active: 1}, admin);
        assert.equal((await request('GET', '/host', {headers: {Authorization: basic('erin', 'erinpw')}})).status, 200);
    });

    test('the admin account can be neither renamed nor deactivated', async () => {
        assert.equal((await postJson('/api/updateUserActive', {userName: 'admin', active: 0}, admin)).status, 400);
        assert.equal((await postJson('/api/updateDbUserName', {oldUserName: 'admin', newUserName: 'root'}, admin)).status, 400);
    });

    test('rename a user', async () => {
        await addUser('frank', 'frankpw');
        const res = await postJson('/api/updateDbUserName', {oldUserName: 'frank', newUserName: 'franck'}, admin);
        assert.equal(JSON.parse(res.body).changes, 1);
    });

    test('the JSON body size is limited', async () => {
        const res = await postJson('/api/updateUserPassword', {username: 'dave', password: 'x'.repeat(20000)}, admin);
        assert.equal(res.status, 413);
    });

    test('/log: error page when the file does not exist', async () => {
        const res = await request('GET', '/log', {headers: admin});
        assert.equal(res.status, 400);
    });
});

describe('uploads are refused for foreign quizzes and bad ids', () => {
    // (the success path writes into public/pictures, so it is not exercised here)
    async function upload(user, fields) {
        const form = new FormData();
        Object.entries(fields).forEach(([k, v]) => form.append(k, v));
        form.append('filetoupload', new Blob([Buffer.from('not an image')], {type: 'image/png'}), 'x.png');
        const res = await fetch('http://127.0.0.1:' + port + '/uploadFileAction', {
            method: 'POST', headers: {Authorization: basic(user[0], user[1])}, body: form
        });
        return {status: res.status, body: await res.text()};
    }

    test('ids must be plain integers', async () => {
        for (const bad of ['../../etc', '1.png', '1;2', '', 'abc']) {
            const res = await upload(['alice', 'alicepw'], {quizId: bad, questionId: '1'});
            assert.equal(res.status, 400, 'quizId=' + bad);
        }
    });

    test('unknown quiz: 403, and the temporary file is deleted', async () => {
        const res = await upload(['alice', 'alicepw'], {quizId: '424242', questionId: '1'});
        assert.equal(res.status, 403);
        const fs = require('fs');
        const path = require('path');
        assert.deepEqual(fs.readdirSync(path.join(__dirname, '..', 'tmp', 'uploads')), []);
    });

    test('a quiz of another user: 403; own quiz but unknown question: 404', async () => {
        const created = await new Promise((resolve) => dbo.dbInsertGameQuestions(
            {name: 'Alice quiz', description: '', author: 'alice', questions: [helpers.question(1)]}, resolve));
        const foreign = await upload(['bob', 'bobpw'], {quizId: String(created.gameId), questionId: '1'});
        assert.equal(foreign.status, 403);
        const unknown = await upload(['alice', 'alicepw'], {quizId: String(created.gameId), questionId: '999999'});
        assert.equal(unknown.status, 404);
    });

    test('a user must be logged in', async () => {
        const form = new FormData();
        const res = await fetch('http://127.0.0.1:' + port + '/uploadFileAction', {method: 'POST', body: form});
        assert.equal(res.status, 401);
    });
});

describe('CSV exports', () => {
    test('the CSV of my games uses ";" and is limited to my games', async () => {
        await new Promise((resolve) => dbo.dbInsertGame([{name: 'Mine', description: 'd', active: 1}], 'bob', resolve));
        const res = await request('GET', '/games/export/me', {headers: {Authorization: basic('bob', 'bobpw')}});
        assert.equal(res.status, 200);
        assert.match(res.headers['content-type'], /text\/csv/);
        assert.match(res.body, /Mine/);
        assert.ok(!res.body.includes('Alice quiz'));
        assert.match(res.body.split('\n')[0], /;/);
    });

    test('exports need a login', async () => {
        for (const p of ['/games/export', '/questions/export', '/scores/export', '/scores/export/me', '/games/export/me']) {
            assert.equal((await request('GET', p)).status, 401, p);
        }
    });
});

describe('socket.io: authentication and quiz ownership', () => {
    let aliceCookie, bobCookie, aliceQuizId;

    before(async () => {
        aliceCookie = await login('alice', 'alicepw');
        bobCookie = await login('bob', 'bobpw');
    });

    test('a cross-site WebSocket handshake is refused', async () => {
        await assert.rejects(connect(aliceCookie, {extraHeaders: {cookie: aliceCookie, Origin: 'http://evil.example'}}));
    });

    test('a forged session cookie is ignored: the client is anonymous', async () => {
        const forged = await connect('kpt_session=' + Buffer.from('{"u":"admin","e":9999999999999}').toString('hex') + '.' + 'a'.repeat(64));
        assert.deepEqual(await ask(forged, 'requestDbNames', 'admin'), []);
    });

    test('anonymous clients cannot create or read quizzes', async () => {
        const anon = await connect();
        const expired = waitFor(anon, 'sessionExpired');
        anon.emit('newQuiz', {name: 'x', questions: [helpers.question(1)]});
        await expired;
        assert.equal(await ask(anon, 'requestDbGame', 1), null);
        assert.deepEqual(await ask(anon, 'requestDbQuestions', 1), []);
    });

    test('newQuiz stores the quiz under the logged-in user, whatever the client sends', async () => {
        const alice = await connect(aliceCookie);
        const started = waitFor(alice, 'startGameFromCreator');
        alice.emit('newQuiz', {
            name: 'Geo', description: 'countries', author: 'bob',
            questions: [
                {question: 'Capital of France?', answer1: 'Paris', answer2: 'Rome', answer3: 'Oslo', answer4: 'Bern', correct: 1, timeToAnswer: 10, points: 100, bonus: 0},
                {question: 'Capital of Italy?', answer1: 'Paris', answer2: 'Rome', answer3: 'Oslo', answer4: 'Bern', correct: 2, timeToAnswer: 10, points: 100, bonus: 1}
            ]
        });
        aliceQuizId = await started;
        assert.ok(aliceQuizId > 0);
        let quiz;
        dbo.dbQueryGame(aliceQuizId, (r) => { quiz = r; });
        assert.equal(quiz.username, 'alice');
    });

    test('invalid quizzes are refused without crashing the server', async () => {
        const alice = await connect(aliceCookie);
        const before = await new Promise((resolve) => dbo.dbQueryAllGames(resolve));
        alice.emit('newQuiz', null);
        alice.emit('newQuiz', {name: '', questions: []});
        alice.emit('newQuiz', {name: 'x', questions: [{question: 'q', answer1: 'a'}]});
        alice.emit('newQuiz', {name: 'x', questions: [helpers.question(1, {correct: 9})]});
        alice.emit('newQuiz', 'garbage');
        alice.emit('does-not-exist', {});
        await new Promise((r) => setTimeout(r, 300));
        const after = await new Promise((resolve) => dbo.dbQueryAllGames(resolve));
        assert.equal(after.length, before.length);
        const names = await ask(alice, 'requestDbNames', 'alice');
        assert.ok(names.some((q) => q.id === aliceQuizId), 'the server still serves the existing quiz');
        assert.ok(names.every((q) => q.name !== 'x'), 'no invalid quiz was created');
    });

    test('only the author (or admin) reads a quiz and its correct answers', async () => {
        const alice = await connect(aliceCookie);
        const bob = await connect(bobCookie);
        assert.equal((await ask(alice, 'requestDbGame', aliceQuizId)).name, 'Geo');
        assert.equal((await ask(alice, 'requestDbQuestions', aliceQuizId)).length, 2);
        assert.equal(await ask(bob, 'requestDbGame', aliceQuizId), null);
        assert.deepEqual(await ask(bob, 'requestDbQuestions', aliceQuizId), []);
        const admin = await connect(await login('admin', 'adminpw'));
        assert.equal((await ask(admin, 'requestDbGame', aliceQuizId)).name, 'Geo');
    });

    test('requestDbNames only returns the quizzes of the connected user', async () => {
        const bob = await connect(bobCookie);
        const names = await ask(bob, 'requestDbNames', 'alice');
        assert.ok(names.every((q) => q.username === 'bob'));
    });

    test('updateQuizz: a stranger cannot modify, the author can', async () => {
        const bob = await connect(bobCookie);
        bob.emit('updateQuizz', {id: aliceQuizId, name: 'hacked', description: '', questions: []});
        await new Promise((r) => setTimeout(r, 300));
        let quiz;
        dbo.dbQueryGame(aliceQuizId, (r) => { quiz = r; });
        assert.equal(quiz.name, 'Geo');

        const alice = await connect(aliceCookie);
        const questions = await ask(alice, 'requestDbQuestions', aliceQuizId);
        const done = waitFor(alice, 'startGameFromEditor');
        alice.emit('updateQuizz', {
            id: aliceQuizId, name: 'Geography', description: 'new',
            questions: questions.map((q) => ({id: q.question_id, operation: 'update', question: q.question, answers: [q.answer1, q.answer2, q.answer3, q.answer4],
                correct: q.correct, time: q.time, points: q.points, morepoints: q.morepoints, active: 1, ordre: q.ordre}))
        });
        assert.equal(await done, aliceQuizId);
        dbo.dbQueryGame(aliceQuizId, (r) => { quiz = r; });
        assert.equal(quiz.name, 'Geography');
    });

    test('a stranger cannot host a quiz', async () => {
        const bob = await connect(bobCookie);
        const refused = waitFor(bob, 'noGameFound');
        bob.emit('host-join', {id: aliceQuizId});
        await refused;
        assert.equal(games.games.length, 0);
    });
});

describe('socket.io: a complete game', () => {
    let aliceCookie, quizId;

    before(async () => {
        aliceCookie = await login('alice', 'alicepw');
        quizId = await new Promise((resolve) => dbo.dbQueryAllActiveGamesOfUser('alice', (rows) => resolve(rows.find((g) => g.name === 'Geography').id)));
    });

    test('host, player, answers, scores', async () => {
        // 1. the host opens the lobby: PIN + QR code
        const host1 = await connect(aliceCookie);
        const pinShown = waitFor(host1, 'showGamePin');
        const qr = waitFor(host1, 'showQRCode');
        host1.emit('host-join', {id: quizId});
        const {pin, gameid} = await pinShown;
        assert.equal(gameid, quizId);
        assert.ok(pin >= 10000 && pin <= 99999);
        assert.match((await qr).qr, /^data:image\/png;base64,/);

        // 2. a player joins with the PIN (no login)
        const player1 = await connect();
        const lobby = waitFor(host1, 'updatePlayerLobby');
        player1.emit('player-join', {name: 'Zoé', pin});
        const lobbyPlayers = await lobby;
        assert.equal(lobbyPlayers.length, 1);
        assert.equal(lobbyPlayers[0].name, 'Zoé');

        // a wrong PIN, and an invalid name, are refused
        const stranger = await connect();
        const noLobby = waitFor(stranger, 'lobbyNoGameFound');
        stranger.emit('player-join', {name: 'X', pin: 11111});
        await noLobby;
        const noName = waitFor(stranger, 'lobbyNoGameFound');
        stranger.emit('player-join', {name: '   ', pin});
        await noName;

        // 3. the host starts the game, the pages change (new sockets)
        const started = waitFor(host1, 'gameStarted');
        host1.emit('startGame');
        const oldHostId = await started;
        assert.equal(oldHostId, host1.id);
        const oldPlayerId = player1.id;
        host1.close();
        player1.close();

        const host = await connect(aliceCookie);
        const firstQuestion = waitFor(host, 'gameQuestions');
        host.emit('host-join-game', {id: oldHostId});
        const q1 = await firstQuestion;
        assert.equal(q1.q1, 'Capital of France?');
        assert.equal(q1.correct, 1);
        assert.equal(q1.questionNum, 1);
        assert.equal(q1.totalQuestions, 2);
        assert.equal(q1.playersInGame, 1);

        const player = await connect();
        const gameData = waitFor(player, 'playerGameData');
        player.emit('player-join-game', {id: oldPlayerId});
        const [playerData] = await gameData;
        assert.equal(playerData.length, 1);

        // 4. a good answer is scored by the server; a second answer to the same question is ignored
        const result = waitFor(player, 'answerResult');
        const over = waitFor(host, 'questionOver');
        player.emit('playerAnswer', 1);
        assert.deepEqual(await result, {statut: true, points: 100});
        assert.equal((await over).statut, 'allAnswered');
        const noSecond = stays(player, 'answerResult');
        player.emit('playerAnswer', 2);
        assert.equal(await noSecond, true);
        assert.equal(players.getPlayer(player.id).score, 100);

        // 5. next question (bonus question): a wrong answer gives 0 point
        const q2Promise = waitFor(host, 'gameQuestions');
        const nextForPlayer = waitFor(player, 'nextQuestionPlayer');
        host.emit('nextQuestion');
        const q2 = await q2Promise;
        assert.equal(q2.q1, 'Capital of Italy?');
        assert.deepEqual(await nextForPlayer, {currentQuestion: 2, nbQuestions: 2});
        const wrong = waitFor(player, 'answerResult');
        player.emit('playerAnswer', 1);
        assert.deepEqual(await wrong, {statut: false, points: 0});

        // 6. the end: GameOver with the ranking, and the score is saved in the database
        const gameOver = waitFor(player, 'GameOver');
        host.emit('nextQuestion');
        const ranking = await gameOver;
        assert.equal(ranking[0].name, 'Zoé');
        assert.equal(ranking[0].score, 100);
        const scores = await new Promise((resolve) => dbo.dbQueryScores(resolve));
        const mine = scores.filter((s) => s.pseudo === 'Zoé');
        assert.equal(mine.length, 1);
        assert.equal(mine[0].score, 100);
        assert.equal(mine[0].quizz_id, quizId);

        // 7. the host cancels: the game and its players are removed from memory
        const cancelled = waitFor(player, 'cancelHostPlayerGame');
        host.emit('cancelGame');
        await cancelled;
        assert.equal(games.games.length, 0);
        assert.equal(players.players.length, 0);
    });

    test('answers outside the question time are ignored (the server measures the time)', async () => {
        const host1 = await connect(aliceCookie);
        const pinShown = waitFor(host1, 'showGamePin');
        host1.emit('host-join', {id: quizId});
        const {pin} = await pinShown;
        const player1 = await connect();
        const lobby = waitFor(host1, 'updatePlayerLobby');
        player1.emit('player-join', {name: 'Late', pin});
        await lobby;
        const started = waitFor(host1, 'gameStarted');
        host1.emit('startGame');
        const oldHostId = await started;
        const oldPlayerId = player1.id;
        host1.close();
        player1.close();

        const host = await connect(aliceCookie);
        const firstQuestion = waitFor(host, 'gameQuestions');
        host.emit('host-join-game', {id: oldHostId});
        await firstQuestion;
        const player = await connect();
        const gameData = waitFor(player, 'playerGameData');
        player.emit('player-join-game', {id: oldPlayerId});
        await gameData;

        // the question was sent a minute ago
        games.getGame(host.id).questionStart = Date.now() - 60000;
        const none = stays(player, 'answerResult', 400);
        player.emit('playerAnswer', 1);
        assert.equal(await none, true);
        assert.equal(players.getPlayer(player.id).score, 0);

        // invalid answers are ignored as well
        games.getGame(host.id).questionStart = Date.now();
        const none2 = stays(player, 'answerResult', 400);
        player.emit('playerAnswer', 7);
        player.emit('playerAnswer', 'abc');
        player.emit('playerAnswer', null);
        assert.equal(await none2, true);

        // a player, or an outsider, cannot drive the game
        player.emit('nextQuestion');
        player.emit('timeUp');
        player.emit('cancelGame');
        await new Promise((r) => setTimeout(r, 300));
        assert.equal(games.games.length, 1);

        host.emit('cancelGame');
        await new Promise((r) => setTimeout(r, 200));
    });

    test('a host disconnecting from the lobby ends the game and sends the players back', async () => {
        const host = await connect(aliceCookie);
        const pinShown = waitFor(host, 'showGamePin');
        host.emit('host-join', {id: quizId});
        const {pin} = await pinShown;
        const player = await connect();
        const lobby = waitFor(host, 'updatePlayerLobby');
        player.emit('player-join', {name: 'Left', pin});
        await lobby;
        const hostGone = waitFor(player, 'hostDisconnect');
        host.close();
        await hostGone;
        await new Promise((r) => setTimeout(r, 100));
        assert.equal(games.games.length, 0);
        assert.equal(players.players.length, 0);
    });

    test('a player leaving the lobby is removed from the list of the host', async () => {
        const host = await connect(aliceCookie);
        const pinShown = waitFor(host, 'showGamePin');
        host.emit('host-join', {id: quizId});
        const {pin} = await pinShown;
        const player = await connect();
        const joined = waitFor(host, 'updatePlayerLobby');
        player.emit('player-join', {name: 'Gone', pin});
        assert.equal((await joined).length, 1);
        const left = waitFor(host, 'updatePlayerLobby');
        player.close();
        assert.equal((await left).length, 0);
        host.close();
        await new Promise((r) => setTimeout(r, 100));
    });

    test('the PIN of the URL is sent back to the client (join by QR code)', async () => {
        const socket = ioClient('http://127.0.0.1:' + port, {
            forceNew: true, reconnection: false, transports: ['websocket'], forceNode: true,
            extraHeaders: {referer: 'http://127.0.0.1:' + port + '/?pin=43210'}
        });
        clients.push(socket);
        const [pin, acknowledge] = await waitFor(socket, 'updatePin'); // sent with an acknowledgement callback
        assert.equal(pin, '43210');
        assert.equal(typeof acknowledge, 'function');
    });
});
