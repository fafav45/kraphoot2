// "Mes quiz" page: the quizzes of the logged-in account (the server decides who that is, from the session cookie)
var socket = io();
var ADMIN_USER = 'admin';

function showMessage(text) {
    var p = document.getElementById('message');
    p.textContent = text || '';
    p.style.display = text ? 'block' : 'none';
}

// "Connecté : name", and the link to the administration page for admin only
function showAccount() {
    fetch('/whoami', {headers: {'X-Requested-With': 'fetch'}, credentials: 'same-origin'})
        .then(function(response) {
            if (!response.ok) throw new Error('whoami ' + response.status);
            return response.json();
        })
        .then(function(data) {
            document.getElementById('accountName').textContent = 'Connecté : ' + data.user;
            if (data.user === ADMIN_USER) document.getElementById('adminLink').style.display = '';
        })
        .catch(function() {
            document.getElementById('accountName').textContent = '';
        });
}

function actionLink(text, href, className) {
    var a = document.createElement('a');
    a.className = className || 'link';
    a.href = href;
    a.textContent = text;
    return a;
}

function quizRow(quiz) {
    var id = Number(quiz.id);

    var gameDiv = document.createElement('div');
    gameDiv.classList.add('gameDiv');
    gameDiv.setAttribute('data-quizzid', id);

    var name = document.createElement('div');
    name.classList.add('gameName');
    name.textContent = quiz.name;

    var desc = document.createElement('div');
    desc.classList.add('gameDescription');
    desc.textContent = quiz.description;

    var actions = document.createElement('div');
    actions.classList.add('gameActions');

    var start = actionLink('Lancer', '/host/?id=' + id, 'btn');
    var edit = actionLink('Modifier', '/create/quiz-editor/?id=' + id, 'btn btnSecondary');
    var del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn btnDanger';
    del.textContent = 'Supprimer';
    del.addEventListener('click', function() { deleteQuiz(id, quiz.name); });

    actions.appendChild(start);
    actions.appendChild(edit);
    actions.appendChild(del);

    gameDiv.appendChild(name);
    gameDiv.appendChild(desc);
    gameDiv.appendChild(actions);
    return gameDiv;
}

function loadQuizzes() {
    // the name sent is ignored by the server: only the quizzes of the logged-in account come back
    socket.emit('requestDbNames', '', function(data) {
        var div = document.getElementById('game-list');
        div.textContent = ''; // empty the list
        data = Array.isArray(data) ? data : [];
        if (data.length === 0) {
            var empty = document.createElement('div');
            empty.classList.add('subtitle');
            empty.textContent = 'Aucun quiz pour le moment.';
            div.appendChild(empty);
            return;
        }
        data.forEach(function(quiz) { div.appendChild(quizRow(quiz)); });
    });
}

// logical deletion: the quiz is hidden, an administrator can bring it back
function deleteQuiz(id, name) {
    if (!window.confirm('Supprimer le quiz « ' + name + ' » ?')) return;
    showMessage('');
    socket.emit('deleteQuiz', id, function(answer) {
        if (answer && answer.ok) {
            loadQuizzes();
        } else {
            showMessage('Suppression impossible' + (answer && answer.err ? ' : ' + answer.err : '.'));
        }
    });
}

socket.on('connect', loadQuizzes);

// the session cookie expired (long idle page): reload, the server then redirects to the login page
socket.on('sessionExpired', function() {
    window.location.reload();
});

showAccount();
