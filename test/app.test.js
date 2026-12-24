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

    test('the administration page is the new one, with its script and style', async () => {
        const admin = {Authorization: basic('admin', 'adminpw')};
        const page = await request('GET', '/admin', {headers: admin});
        assert.equal(page.status, 200);
        assert.match(page.body, /adminPage\.js/);
        assert.match(page.body, /id="usersSection"/);
        assert.doesNotMatch(page.body, /phplite/i);
        assert.equal((await request('GET', '/js/adminPage.js')).status, 200);
        assert.equal((await request('GET', '/css/admin.css')).status, 200);
        assert.equal((await request('GET', '/js/editUsers.js')).status, 404);
    });

    test('/editUsers redirects to /admin and stays admin only', async () => {
        const res = await request('GET', '/editUsers', {headers: {Authorization: basic('admin', 'adminpw')}});
        assert.equal(res.status, 302);
        assert.equal(res.headers.location, '/admin');
        assert.equal((await request('GET', '/editUsers', {headers: {Authorization: basic('alice', 'alicepw')}})).status, 401);
    });

    test('the quiz editor page is served to a logged-in account with its own style', async () => {
        const res = await request('GET', '/create/quiz-editor/?id=1', {headers: {Authorization: basic('alice', 'alicepw')}});
        assert.equal(res.status, 200);
        assert.match(res.body, /quizEditor\.css/);
        assert.match(res.body, /id="saveButton"/);
        assert.equal((await request('GET', '/css/quizEditor.css')).status, 200);
        assert.equal((await request('GET', '/create/quiz-editor/')).status, 401);
    });

    test('the quiz creator page is rendered with the shared question form', async () => {
        const res = await request('GET', '/create/quiz-creator', {headers: {Authorization: basic('alice', 'alicepw')}});
        assert.equal(res.status, 200);
        assert.match(res.body, /quizEditor\.css/);
        assert.match(res.body, /\/js\/libs\/quizForm\.js/);
        assert.match(res.body, /<div id="author" style="display: none;">alice<\/div>/);
        assert.match(res.body, /id="saveButton"/);
        assert.equal((await request('GET', '/js/libs/quizForm.js')).status, 200);
        assert.equal((await request('GET', '/css/quizCreator.css')).status, 404);
    });
    test('/logout clears the cookie and asks for new credentials', async () => {
        const res = await request('GET', '/logout');
        assert.equal(res.status, 401);
        assert.match(res.headers['set-cookie'][0], /kpt_session=;/);
    });

    test('the pug pages are rendered with the logged-in user', async () => {
        const res = await request('GET', '/create/quiz-creator', {headers: {Authorization: basic('alice', 'alicepw')}});
        assert.equal(res.status, 200);
        assert.match(res.headers['content-type'], /html/);
    });

    test('"Mes quiz" (/kptadmin) is served to a logged-in account, and needs a login', async () => {
        const res = await request('GET', '/kptadmin', {headers: {Authorization: basic('alice', 'alicepw')}});
        assert.equal(res.status, 200);
        assert.match(res.headers['content-type'], /html/);
        assert.match(res.body, /myQuizzes\.js/);
        assert.equal((await request('GET', '/kptadmin')).status, 401);
        const browser = await request('GET', '/kptadmin', {headers: {Accept: 'text/html'}});
        assert.equal(browser.status, 303);
        assert.equal(browser.headers.location, '/login?next=%2Fkptadmin');
    });

    test('the page script is served, and the old quiz list page is gone', async () => {
        const script = await request('GET', '/js/myQuizzes.js');
        assert.equal(script.status, 200);
        assert.equal((await request('GET', '/js/create.js')).status, 404);
    });

    test('/create redirects to /kptadmin', async () => {
        const res = await request('GET', '/create', {headers: {Authorization: basic('alice', 'alicepw')}});
        assert.equal(res.status, 302);
        assert.equal(res.headers.location, '/kptadmin');
        assert.equal((await request('GET', '/create')).status, 401);
    });
});

describe('login form and session cookie', () => {
    const html = {Accept: 'text/html'};
    const form = (data) => new URLSearchParams(data).toString();
    const postForm = (data) => request('POST', '/login', {
        headers: {'Content-Type': 'application/x-www-form-urlencoded'},
        body: form(data)
    });

    test('GET /login is public and shows the form', async () => {
        const res = await request('GET', '/login');
        assert.equal(res.status, 200);
        assert.match(res.body, /name="username"/);
        assert.match(res.body, /name="password"/);
    });

    test('a good login sets the cookie and redirects to the requested page', async () => {
        const res = await postForm({username: 'alice', password: 'alicepw', next: '/host'});
        assert.equal(res.status, 303);
        assert.equal(res.headers.location, '/host');
        assert.match(res.headers['set-cookie'][0], /^kpt_session=.+; .*HttpOnly/i);
    });

    test('a bad login shows a fixed message, without a cookie', async () => {
        for (const data of [{username: 'alice', password: 'wrong'}, {username: 'nobody', password: 'x'}, {username: 'alice'}]) {
            const res = await postForm(data);
            assert.equal(res.status, 401);
            assert.match(res.body, /Identifiants invalides, ou compte désactivé/);
            assert.equal(res.headers['set-cookie'], undefined);
        }
    });

    test('only internal paths are accepted as the page to go back to', async () => {
        for (const next of ['//evil.example', 'https://evil.example', '/\\evil.example', 'javascript:alert(1)']) {
            const res = await postForm({username: 'alice', password: 'alicepw', next});
            assert.equal(res.status, 303);
            assert.equal(res.headers.location, '/kptadmin', next);
        }
    });

    test('the page to go back to is escaped in the form', async () => {
        const res = await request('GET', '/login?next=' + encodeURIComponent('/x"><script>'));
        assert.ok(!res.body.includes('<script>'));
    });

    test('the cookie alone opens a protected page, without the Basic header', async () => {
        const cookie = (await postForm({username: 'alice', password: 'alicepw'})).headers['set-cookie'][0].split(';')[0];
        const res = await request('GET', '/host', {headers: {Cookie: cookie}});
        assert.equal(res.status, 200);
        const who = await request('GET', '/whoami', {headers: {Cookie: cookie}});
        assert.deepEqual(JSON.parse(who.body), {user: 'alice'});
    });

    test('/whoami follows the logged-in account', async () => {
        const bobCookie = await login('bob', 'bobpw');
        const who = await request('GET', '/whoami', {headers: {Cookie: bobCookie}});
        assert.deepEqual(JSON.parse(who.body), {user: 'bob'});
        assert.equal((await request('GET', '/whoami')).status, 401);
    });

    test('a browser without session is redirected to the login form, scripts get a 401', async () => {
        const res = await request('GET', '/kptadmin', {headers: html});
        assert.equal(res.status, 303);
        assert.equal(res.headers.location, '/login?next=%2Fkptadmin');
        const script = await request('GET', '/kptadmin');
        assert.equal(script.status, 401);
        assert.match(script.headers['www-authenticate'], /^Basic/);
    });

    test('a bad Basic header is not rescued by the cookie', async () => {
        const cookie = await login('alice', 'alicepw');
        const res = await request('GET', '/host', {headers: {Cookie: cookie, Authorization: basic('alice', 'wrong')}});
        assert.equal(res.status, 401);
    });

    test('a normal user opening /admin in a browser gets a 403 page, not a login loop', async () => {
        const cookie = await login('alice', 'alicepw');
        const res = await request('GET', '/admin', {headers: Object.assign({Cookie: cookie}, html)});
        assert.equal(res.status, 403);
        assert.match(res.body, /href="\/kptadmin"/);
        const admin = await request('GET', '/admin', {headers: {Cookie: await login('admin', 'adminpw')}});
        assert.equal(admin.status, 200);
    });

    test('/logout clears the cookie and sends a browser back to the login form', async () => {
        const res = await request('GET', '/logout', {headers: html});
        assert.equal(res.status, 303);
        assert.equal(res.headers.location, '/login');
        assert.match(res.headers['set-cookie'][0], /kpt_session=;/);
    });

    test('the socket reads the cookie set by the login form', async () => {
        const cookie = (await postForm({username: 'bob', password: 'bobpw'})).headers['set-cookie'][0].split(';')[0];
        const socket = await connect(cookie);
        assert.ok(socket.connected);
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

    test('/api/users gives the number of quizzes of each account, deleted ones included', async () => {
        await addUser('quizzy', 'quizzypw');
        await new Promise((resolve) => dbo.dbInsertGame([{name: 'q1', description: '', active: 1}, {name: 'q2', description: '', active: 0}], 'quizzy', resolve));
        const users = JSON.parse((await request('GET', '/api/users', {headers: admin})).body);
        assert.equal(users.find((u) => u.username === 'quizzy').quizCount, 2);
        assert.equal(users.find((u) => u.username === 'bob').quizCount >= 0, true);
        assert.ok(users.every((u) => Object.keys(u).sort().join() === 'active,quizCount,username'));
    });

    describe('quizzes of an account and logical deletion', () => {
        let quizId;

        before(async () => {
            await addUser('gina', 'ginapw');
            const created = await new Promise((resolve) => dbo.dbInsertGameQuestions(
                {name: 'Gina quiz', description: 'desc', author: 'gina', questions: [helpers.question(1), helpers.question(2)]}, resolve));
            quizId = created.gameId;
        });

        const listOf = async (user) => JSON.parse((await request('GET', '/api/users/' + encodeURIComponent(user) + '/games', {headers: admin})).body);

        test('the list gives the state and the number of questions, and is admin only', async () => {
            const list = await listOf('gina');
            assert.deepEqual(list.map((g) => ({id: g.id, name: g.name, description: g.description, active: g.active, questions: g.questions})),
                [{id: quizId, name: 'Gina quiz', description: 'desc', active: 1, questions: 2}]);
            assert.equal((await request('GET', '/api/users/gina/games', {headers: {Authorization: basic('alice', 'alicepw')}})).status, 401);
            assert.equal((await request('GET', '/api/users/gina/games')).status, 401);
        });

        test('an invalid or unknown account is refused or empty', async () => {
            assert.equal((await request('GET', '/api/users/a%3Ab/games', {headers: admin})).status, 400);
            assert.deepEqual(await listOf('nobody-here'), []);
        });

        test('the admin deletes then brings back a quiz of another account', async () => {
            const del = await postJson('/api/updateGameActive', {id: quizId, active: 0}, admin);
            assert.equal(JSON.parse(del.body).changes, 1);
            assert.equal((await listOf('gina'))[0].active, 0);
            assert.equal((await listOf('gina'))[0].questions, 2, 'the questions are kept');
            // hidden from its author
            const ginaCookie = await login('gina', 'ginapw');
            const socket = await connect(ginaCookie);
            assert.equal((await ask(socket, 'requestDbNames', 'gina')).some((q) => q.id === quizId), false);

            const back = await postJson('/api/updateGameActive', {id: quizId, active: 1}, admin);
            assert.equal(JSON.parse(back.body).changes, 1);
            assert.equal((await listOf('gina'))[0].active, 1);
            assert.equal((await ask(socket, 'requestDbNames', 'gina')).some((q) => q.id === quizId), true);
        });

        test('the activation route needs admin, the header and a same-site request', async () => {
            const notAdmin = await postJson('/api/updateGameActive', {id: quizId, active: 0}, {Authorization: basic('alice', 'alicepw')});
            assert.equal(notAdmin.status, 401);
            const noHeader = await request('POST', '/api/updateGameActive', {headers: Object.assign({'Content-Type': 'application/json'}, admin), body: JSON.stringify({id: quizId, active: 0})});
            assert.equal(noHeader.status, 400);
            const foreign = await postJson('/api/updateGameActive', {id: quizId, active: 0}, Object.assign({Origin: 'http://evil.example'}, admin));
            assert.equal(foreign.status, 403);
            assert.equal((await listOf('gina'))[0].active, 1, 'nothing changed');
            assert.equal((await request('GET', '/api/updateGameActive', {headers: admin})).status, 404);
        });

        test('invalid ids and states are refused, an unknown quiz is a 404', async () => {
            for (const body of [{}, {id: '1', active: 0}, {id: 0, active: 0}, {id: -3, active: 0}, {id: 1.5, active: 0},
                {id: quizId}, {id: quizId, active: 2}, {id: quizId, active: '0'}, {id: quizId, active: true}]) {
                assert.equal((await postJson('/api/updateGameActive', body, admin)).status, 400, JSON.stringify(body));
            }
            assert.equal((await postJson('/api/updateGameActive', {id: 424242, active: 0}, admin)).status, 404);
        });
    });

    describe('/api/log (last lines of the log)', () => {
        const fs = require('fs');
        const logPath = process.env.KRAPHOOT_LOG_PATH;
        const lines = (res) => JSON.parse(res.body);

        after(() => { try { fs.unlinkSync(logPath); } catch (e) { /* already removed */ } });

        test('a missing log file is reported, not thrown', async () => {
            try { fs.unlinkSync(logPath); } catch (e) { /* not there */ }
            const res = await request('GET', '/api/log', {headers: admin});
            assert.equal(res.status, 400);
            assert.equal(lines(res).ok, false);
        });

        test('admin only', async () => {
            assert.equal((await request('GET', '/api/log', {headers: {Authorization: basic('alice', 'alicepw')}})).status, 401);
            assert.equal((await request('GET', '/api/log')).status, 401);
        });

        test('a small log is returned entirely, a request for fewer lines keeps the last ones', async () => {
            fs.writeFileSync(logPath, ['one', 'two', 'three', 'four'].join('\n') + '\n');
            const all = lines(await request('GET', '/api/log', {headers: admin}));
            assert.deepEqual(all.lines, ['one', 'two', 'three', 'four']);
            assert.equal(all.truncated, false);
            const last = lines(await request('GET', '/api/log?lines=2', {headers: admin}));
            assert.deepEqual(last.lines, ['three', 'four']);
            assert.equal(last.truncated, true);
        });

        test('a huge log is only read from its end, and the number of lines is bounded', async () => {
            const big = [];
            for (let i = 0; i < 20000; i++) big.push('line ' + i + ' ' + 'x'.repeat(40));
            fs.writeFileSync(logPath, big.join('\n') + '\n'); // about 1 MB
            const res = await request('GET', '/api/log?lines=100000', {headers: admin});
            assert.equal(res.status, 200);
            const out = lines(res);
            assert.equal(out.truncated, true);
            assert.ok(out.lines.length <= 500, 'at most 500 lines');
            assert.equal(out.lines[out.lines.length - 1], 'line 19999 ' + 'x'.repeat(40));
            assert.ok(out.lines.every((l) => /^line \d+ x{40}$/.test(l)), 'no cut line at the start');
            assert.ok(res.body.length < 100 * 1024);
            for (const bad of ['abc', '-5', '0']) {
                const r = lines(await request('GET', '/api/log?lines=' + bad, {headers: admin}));
                assert.ok(r.lines.length >= 1 && r.lines.length <= 200, 'lines=' + bad);
            }
        });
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

describe('question pictures', () => {
    const fs = require('fs');
    const sharp = require('sharp');
    const alice = {Authorization: basic('alice', 'alicepw')};
    const bob = {Authorization: basic('bob', 'bobpw')};
    const admin = {Authorization: basic('admin', 'adminpw')};
    let quizId, questionIds;

    const pictureFile = (q) => require('../server/pictures').picturePath(quizId, q);
    const fetchHeader = {'X-Requested-With': 'fetch'};

    async function upload(headers, fields, buffer, type = 'image/png') {
        const form = new FormData();
        Object.entries(fields).forEach(([k, v]) => form.append(k, v));
        form.append('filetoupload', new Blob([buffer], {type}), 'x.png');
        const res = await fetch('http://127.0.0.1:' + port + '/uploadFileAction', {method: 'POST', headers, body: form});
        return {status: res.status, type: res.headers.get('content-type'), body: await res.text()};
    }
    const remove = (headers, body) => postJson('/deleteQuestionPicture', body, headers);

    before(async () => {
        const created = await new Promise((resolve) => dbo.dbInsertGameQuestions(
            {name: 'Pictures', description: '', author: 'alice', questions: [helpers.question(1), helpers.question(2)]}, resolve));
        quizId = created.gameId;
        questionIds = await new Promise((resolve) => dbo.dbQueryActiveQuestions(quizId, (rows) => resolve(rows.map((r) => r.question_id))));
    });

    test('the picture is stored under the temporary picture folder, as <quizId>_<questionId>.png', async () => {
        assert.ok(pictureFile(questionIds[0]).startsWith(process.env.KRAPHOOT_PICTURE_PATH));
        const png = await sharp({create: {width: 40, height: 20, channels: 3, background: '#336699'}}).png().toBuffer();
        const res = await upload(Object.assign({}, alice, fetchHeader), {quizId: String(quizId), questionId: String(questionIds[0])}, png);
        assert.equal(res.status, 200);
        assert.match(res.type, /application\/json/); // the editor asks for JSON with X-Requested-With
        assert.equal(JSON.parse(res.body).ok, true);
        const meta = await sharp(pictureFile(questionIds[0])).metadata();
        assert.equal(meta.format, 'png');
        assert.equal(meta.height, 500);
        assert.deepEqual(fs.readdirSync(require('path').join(__dirname, '..', 'tmp', 'uploads')), []);
    });

    test('without the header the upload page still answers with HTML', async () => {
        const res = await upload(alice, {quizId: '424242', questionId: '1'}, Buffer.from('x'));
        assert.equal(res.status, 403);
        assert.match(res.type, /text\/html/);
    });

    test('the host receives the picture URL of the question, and nothing for the others', () => {
        const {pictureUrl} = require('../server/pictures');
        assert.equal(pictureUrl(quizId, questionIds[0]), '../../pictures/' + quizId + '_' + questionIds[0] + '.png');
        assert.equal(pictureUrl(quizId, questionIds[1]), '');
        assert.equal(pictureUrl('../x', 1), '');
    });

    test('the picture is served as a static file', async () => {
        const unknown = await request('GET', '/pictures/' + quizId + '_' + questionIds[1] + '.png');
        assert.equal(unknown.status, 404);
    });

    test('deletion: needs a login and the fetch header, refuses bad ids and foreign quizzes', async () => {
        assert.equal((await request('POST', '/deleteQuestionPicture', {headers: {'Content-Type': 'application/json'}, body: '{}'})).status, 401);
        // an upload first, so that there is something to protect
        const png = await sharp({create: {width: 10, height: 10, channels: 3, background: '#fff'}}).png().toBuffer();
        await upload(Object.assign({}, alice, fetchHeader), {quizId: String(quizId), questionId: String(questionIds[0])}, png);

        const noHeader = await request('POST', '/deleteQuestionPicture', {
            headers: Object.assign({'Content-Type': 'application/json'}, alice), body: JSON.stringify({quizId, questionId: questionIds[0]})});
        assert.equal(noHeader.status, 400);
        for (const bad of [{quizId: '1', questionId: '1'}, {quizId, questionId: '../x'}, {quizId: -1, questionId: 1}, {}]) {
            assert.equal((await remove(alice, bad)).status, 400, JSON.stringify(bad));
        }
        assert.equal((await remove(bob, {quizId, questionId: questionIds[0]})).status, 403);
        assert.ok(fs.existsSync(pictureFile(questionIds[0])), 'a stranger can not remove the picture');
    });

    test('the author removes the picture; a second removal says there is none', async () => {
        const res = await remove(alice, {quizId, questionId: questionIds[0]});
        assert.equal(res.status, 200);
        assert.ok(!fs.existsSync(pictureFile(questionIds[0])));
        assert.equal((await remove(alice, {quizId, questionId: questionIds[0]})).status, 404);
    });

    test('deactivating a question in the editor removes its picture, a modified one keeps it', async () => {
        const png = await sharp({create: {width: 10, height: 10, channels: 3, background: '#fff'}}).png().toBuffer();
        for (const q of questionIds) {
            assert.equal((await upload(Object.assign({}, alice, fetchHeader), {quizId: String(quizId), questionId: String(q)}, png)).status, 200);
        }
        const socket = await connect(await login('alice', 'alicepw'));
        const rows = await ask(socket, 'requestDbQuestions', quizId);
        const done = waitFor(socket, 'startGameFromEditor');
        socket.emit('updateQuizz', {id: quizId, name: 'Pictures', description: '', questions: rows.map((q, i) => ({
            id: q.question_id, operation: 'update', question: q.question, answers: [q.answer1, q.answer2, q.answer3, q.answer4],
            correct: q.correct, time: q.time, points: q.points, morepoints: q.morepoints, active: i === 0 ? 0 : 1, ordre: q.ordre}))});
        await done;
        assert.ok(!fs.existsSync(pictureFile(rows[0].question_id)), 'deactivated question: picture removed');
        assert.ok(fs.existsSync(pictureFile(rows[1].question_id)), 'active question: picture kept');
    });

    test('admin can manage the pictures of any quiz', async () => {
        const png = await sharp({create: {width: 10, height: 10, channels: 3, background: '#fff'}}).png().toBuffer();
        const q = questionIds[1];
        assert.equal((await upload(Object.assign({}, admin, fetchHeader), {quizId: String(quizId), questionId: String(q)}, png)).status, 200);
        assert.equal((await remove(admin, {quizId, questionId: q})).status, 200);
    });

    test('the quiz form shows the picture block of an existing question only', () => {
        const source = fs.readFileSync(require('path').join(__dirname, '..', 'public', 'js', 'libs', 'quizForm.js'), 'utf8');
        assert.match(source, /buildPictureBlock\(Number\(q\.quizz_id\), Number\(q\.question_id\)\)/);
        assert.match(source, /\/uploadFileAction/);
        assert.match(source, /\/deleteQuestionPicture/);
        assert.match(source, /function readPictureAnswer/); // a non-JSON answer (login page, refused origin) is explained by its HTTP status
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
        for (const p of ['/games/export', '/questions/export', '/scores/export', '/scores/export/me', '/games/export/me', '/questions/export/me']) {
            assert.equal((await request('GET', p)).status, 401, p);
        }
    });

    describe('global exports are limited to the account, except for admin', () => {
        const alice = {Authorization: basic('alice', 'alicepw')};
        const bob = {Authorization: basic('bob', 'bobpw')};
        const admin = {Authorization: basic('admin', 'adminpw')};
        const get = (p, headers) => request('GET', p, {headers});

        before(async () => {
            for (const [user, name] of [['alice', 'ExportA'], ['bob', 'ExportB']]) {
                const created = await new Promise((resolve) => dbo.dbInsertGameQuestions(
                    {name, description: '', author: user, questions: [helpers.question(1, {question: 'Q of ' + name})]}, resolve));
                await new Promise((resolve) => dbo.dbInsertScore([{pseudo: 'p' + name, quizz_id: created.gameId, score: 10, pin: 1, host_id: 'h'}], resolve));
            }
        });

        test('games, questions and scores of the other account never appear', async () => {
            for (const p of ['/games/export', '/games/export/me', '/questions/export', '/questions/export/me', '/scores/export', '/scores/export/me']) {
                const res = await get(p, alice);
                assert.equal(res.status, 200, p);
                assert.ok(!/ExportB/.test(res.body), p + ' must not contain data of bob');
            }
            assert.match((await get('/games/export', alice)).body, /ExportA/);
            assert.match((await get('/questions/export', alice)).body, /Q of ExportA/);
            assert.match((await get('/questions/export/me', alice)).body, /Q of ExportA/);
            assert.match((await get('/scores/export', alice)).body, /pExportA/);
            assert.ok(!/ExportA/.test((await get('/questions/export', bob)).body));
        });

        test('admin gets the data of every account', async () => {
            for (const p of ['/games/export', '/questions/export']) {
                const body = (await get(p, admin)).body;
                assert.match(body, /Export[AB]/, p);
            }
            assert.match((await get('/games/export', admin)).body, /ExportA[\s\S]*ExportB|ExportB[\s\S]*ExportA/);
            assert.match((await get('/questions/export', admin)).body, /Q of ExportA[\s\S]*Q of ExportB|Q of ExportB[\s\S]*Q of ExportA/);
            const scores = (await get('/scores/export', admin)).body;
            assert.match(scores, /pExportA/);
            assert.match(scores, /pExportB/);
        });

        test('an account without data gets an empty CSV, not an error', async () => {
            await addUser('carol', 'carolpw');
            const carol = {Authorization: basic('carol', 'carolpw')};
            for (const p of ['/games/export', '/games/export/me', '/questions/export', '/questions/export/me', '/scores/export', '/scores/export/me']) {
                const res = await get(p, carol);
                assert.equal(res.status, 200, p);
                assert.match(res.headers['content-type'], /text\/csv/);
                assert.equal(res.body, '', p);
            }
        });
    });
});

describe('CSV imports', () => {
    const alice = {Authorization: basic('alice', 'alicepw')};
    const bob = {Authorization: basic('bob', 'bobpw')};
    const admin = {Authorization: basic('admin', 'adminpw')};
    const HEADER = 'quizz_id;question;answer1;answer2;answer3;answer4;correct;time;morepoints;points;ordre';
    const csvLine = (quizId, text) => [quizId, text, 'a1', 'a2', 'a3', 'a4', '1', '20', '1', '1000', '10'].join(';');

    async function upload(path, headers, csvText) {
        const form = new FormData();
        form.append('filetoupload', new Blob([csvText], {type: 'text/csv'}), 'in.csv');
        const res = await fetch('http://127.0.0.1:' + port + path, {method: 'POST', headers, body: form});
        return {status: res.status, body: await res.text()};
    }

    const newQuiz = (author, name) => new Promise((resolve) => dbo.dbInsertGameQuestions(
        {name, description: '', author, questions: [helpers.question(1)]}, (info) => resolve(info.gameId)));
    const questionsOf = (quizId) => new Promise((resolve) => dbo.dbQueryActiveQuestions(quizId, resolve));

    test('questions are imported into my own quiz', async () => {
        const id = await newQuiz('alice', 'ImportMine');
        const res = await upload('/questions', alice, [HEADER, csvLine(id, 'imported 1'), csvLine(id, 'imported 2')].join('\n'));
        assert.equal(res.status, 200);
        const questions = await questionsOf(id);
        assert.deepEqual(questions.map((q) => q.question).filter((q) => q.startsWith('imported')), ['imported 1', 'imported 2']);
    });

    test('a file with a line for another account is refused entirely, nothing is inserted', async () => {
        const mine = await newQuiz('alice', 'ImportMixedMine');
        const theirs = await newQuiz('bob', 'ImportMixedTheirs');
        const res = await upload('/questions', alice, [HEADER, csvLine(mine, 'mixed ok'), csvLine(theirs, 'mixed foreign')].join('\n'));
        assert.equal(res.status, 403);
        assert.equal((await questionsOf(mine)).filter((q) => q.question.startsWith('mixed')).length, 0);
        assert.equal((await questionsOf(theirs)).filter((q) => q.question.startsWith('mixed')).length, 0);
    });

    test('invalid or unknown quizz_id values are refused', async () => {
        const mine = await newQuiz('alice', 'ImportBad');
        for (const bad of ['', 'abc', '1.5', '-1', '424242']) {
            const res = await upload('/questions', alice, [HEADER, csvLine(mine, 'bad ok'), csvLine(bad, 'bad line')].join('\n'));
            assert.equal(res.status, 403, 'quizz_id=' + bad);
        }
        assert.equal((await questionsOf(mine)).filter((q) => q.question.startsWith('bad')).length, 0);
    });

    test('a deleted quiz of the account cannot receive questions, admin still can', async () => {
        const id = await newQuiz('alice', 'ImportDeleted');
        await new Promise((resolve) => dbo.dbUpdateGameActive({id, active: 0}, resolve));
        assert.equal((await upload('/questions', alice, [HEADER, csvLine(id, 'deleted q')].join('\n'))).status, 403);
        assert.equal((await upload('/questions', admin, [HEADER, csvLine(id, 'deleted q')].join('\n'))).status, 200);
    });

    test('admin can import into the quiz of any account', async () => {
        const id = await newQuiz('bob', 'ImportByAdmin');
        const res = await upload('/questions', admin, [HEADER, csvLine(id, 'by admin')].join('\n'));
        assert.equal(res.status, 200);
        assert.ok((await questionsOf(id)).some((q) => q.question === 'by admin'));
    });

    test('imported quizzes belong to the logged-in account, whatever the CSV columns say', async () => {
        const res = await upload('/games', bob, ['id;name;description;active;username', '1;ForgedGame;d;1;alice'].join('\n'));
        assert.equal(res.status, 200);
        const mine = await new Promise((resolve) => dbo.dbQueryAllMyGames('bob', resolve));
        const alices = await new Promise((resolve) => dbo.dbQueryAllMyGames('alice', resolve));
        const forged = mine.filter((g) => g.name === 'ForgedGame');
        assert.equal(forged.length, 1);
        assert.notEqual(forged[0].id, 1);
        assert.ok(!alices.some((g) => g.name === 'ForgedGame'));
    });

    test('imports need a login', async () => {
        assert.equal((await upload('/questions', {}, HEADER)).status, 401);
        assert.equal((await upload('/games', {}, HEADER)).status, 401);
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

    test('a question may have several correct answers', async () => {
        const alice = await connect(aliceCookie);
        const started = waitFor(alice, 'startGameFromCreator');
        alice.emit('newQuiz', {
            name: 'Multi',
            questions: [helpers.question(1, {correct: '3,1'}), helpers.question(2, {correct: 2})]
        });
        const id = await started;
        const questions = await ask(alice, 'requestDbQuestions', id);
        assert.deepEqual(questions.map((q) => q.correct), [13, 2]);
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

    test('a deleted quiz can not be hosted nor edited by its author; admin sees it but can not host it either', async () => {
        const alice = await connect(aliceCookie);
        const admin = await connect(await login('admin', 'adminpw'));
        dbo.dbUpdateGameActive({id: aliceQuizId, active: 0}, () => {});
        try {
            const refused = waitFor(alice, 'noGameFound');
            alice.emit('host-join', {id: aliceQuizId});
            await refused;
            assert.equal(await ask(alice, 'requestDbGame', aliceQuizId), null);
            assert.deepEqual(await ask(alice, 'requestDbQuestions', aliceQuizId), []);
            assert.ok(!(await ask(alice, 'requestDbNames', 'alice')).some((q) => q.id === aliceQuizId));

            assert.equal((await ask(admin, 'requestDbGame', aliceQuizId)).id, aliceQuizId);
            const refusedAdmin = waitFor(admin, 'noGameFound');
            admin.emit('host-join', {id: aliceQuizId});
            await refusedAdmin;
            assert.equal(games.games.length, 0);
        } finally {
            dbo.dbUpdateGameActive({id: aliceQuizId, active: 1}, () => {});
        }
        assert.equal((await ask(alice, 'requestDbGame', aliceQuizId)).id, aliceQuizId, 'the quiz is back for its author');
    });

    describe('deleteQuiz (logical deletion)', () => {
        const newQuiz = async (cookie, name) => {
            const socket = await connect(cookie);
            const started = waitFor(socket, 'startGameFromCreator');
            socket.emit('newQuiz', {name, questions: [helpers.question(1)]});
            return {socket, id: await started};
        };
        const isActive = (id) => { let q; dbo.dbQueryGame(id, (r) => { q = r; }); return q.active; };

        test('the author deletes his quiz: it disappears from his list but nothing is lost', async () => {
            const {socket: alice, id} = await newQuiz(aliceCookie, 'To delete');
            assert.ok((await ask(alice, 'requestDbNames', 'alice')).some((q) => q.id === id));

            assert.deepEqual(await ask(alice, 'deleteQuiz', id), {ok: true});
            assert.equal(isActive(id), 0);
            assert.ok(!(await ask(alice, 'requestDbNames', 'alice')).some((q) => q.id === id));
            let questions;
            dbo.dbQueryActiveQuestions(id, (r) => { questions = r; });
            assert.equal(questions.length, 1, 'the questions are kept');
        });

        test('deleting a quiz twice is refused the second time', async () => {
            const {socket: alice, id} = await newQuiz(aliceCookie, 'Twice');
            assert.equal((await ask(alice, 'deleteQuiz', id)).ok, true);
            assert.equal((await ask(alice, 'deleteQuiz', id)).ok, false);
        });

        test('a stranger cannot delete the quiz of someone else', async () => {
            const {id} = await newQuiz(aliceCookie, 'Not yours');
            const bob = await connect(bobCookie);
            assert.equal((await ask(bob, 'deleteQuiz', id)).ok, false);
            assert.equal(isActive(id), 1);
        });

        test('admin can delete any quiz', async () => {
            const {id} = await newQuiz(aliceCookie, 'Admin deletes');
            const admin = await connect(await login('admin', 'adminpw'));
            assert.deepEqual(await ask(admin, 'deleteQuiz', id), {ok: true});
            assert.equal(isActive(id), 0);
        });

        test('without session: refused and sessionExpired is sent', async () => {
            const {id} = await newQuiz(aliceCookie, 'Anonymous');
            const anon = await connect();
            const expired = waitFor(anon, 'sessionExpired');
            const answer = await ask(anon, 'deleteQuiz', id);
            await expired;
            assert.equal(answer.ok, false);
            assert.equal(isActive(id), 1);
        });

        test('invalid ids are refused without crashing', async () => {
            const alice = await connect(aliceCookie);
            for (const bad of [null, undefined, 'abc', '1', -1, 0, 1.5, {}, [1], 424242]) {
                assert.equal((await ask(alice, 'deleteQuiz', bad)).ok, false, String(bad));
            }
            alice.emit('deleteQuiz'); // no acknowledgement callback: must not throw
            await new Promise((r) => setTimeout(r, 200));
            assert.equal((await ask(alice, 'requestDbNames', 'alice')).length > 0, true, 'the server still answers');
        });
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
        // the ranking is done once, when the question is over: first place, no previous place yet
        assert.equal(players.getPlayer(player.id).rank, 1);
        assert.equal(players.getPlayer(player.id).previousRank, null);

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
        assert.equal(ranking[0].rank, 1);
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
        games.setQuestionClock(host.id, 10, Date.now() - 60000);
        const none = stays(player, 'answerResult', 400);
        player.emit('playerAnswer', 1);
        assert.equal(await none, true);
        assert.equal(players.getPlayer(player.id).score, 0);

        // invalid answers are ignored as well
        games.setQuestionClock(host.id, 10);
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
