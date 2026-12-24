// "Administration" page: accounts, quizzes of an account, logs, data.
// Every text coming from the database (account names, quiz names...) is inserted with textContent only.
var ADMIN_USER = 'admin';
var TRUNCATE_WORD = 'VIDER';

function showMessage(text, isError) {
    var box = document.getElementById('message');
    box.textContent = text || '';
    box.className = 'adminMessage' + (isError ? ' error' : '');
    box.style.display = text ? 'block' : 'none';
}

// JSON request; the state-changing routes need the X-Requested-With header. Rejects with an Error whose message is shown to the admin.
function api(url, options) {
    options = options || {};
    var headers = {'X-Requested-With': 'fetch'};
    var init = {method: options.method || 'GET', headers: headers, credentials: 'same-origin'};
    if (options.body !== undefined) {
        headers['Content-Type'] = 'application/json';
        init.body = JSON.stringify(options.body);
    }
    return fetch(url, init).then(function(response) {
        if (response.status === 401 || response.status === 403) {
            // the session ended: the server shows the login page
            window.location.reload();
            throw new Error('Session expirée');
        }
        return response.json().catch(function() { return {}; }).then(function(data) {
            if (!response.ok) {
                throw new Error(data.err || data.message || ('Erreur ' + response.status));
            }
            return data;
        });
    });
}

function fail(error) {
    showMessage(error.message || String(error), true);
}

function cell(row, text) {
    var td = document.createElement('td');
    td.textContent = text;
    row.appendChild(td);
    return td;
}

function button(label, className, handler) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn small ' + (className || '');
    b.textContent = label;
    b.addEventListener('click', handler);
    return b;
}

function yesNo(value) {
    return Number(value) === 1 ? 'Oui' : 'Non';
}

/* ---------- Comptes ---------- */

function loadUsers(keepSelected) {
    var selected = keepSelected ? document.getElementById('quizUser').value : '';
    return api('/api/users').then(function(users) {
        var body = document.getElementById('allUsers');
        var select = document.getElementById('quizUser');
        body.textContent = '';
        select.textContent = '';

        users.forEach(function(u) {
            var row = document.createElement('tr');
            if (Number(u.active) !== 1) row.className = 'rowInactive';
            cell(row, u.username);
            cell(row, yesNo(u.active));
            cell(row, String(u.quizCount === undefined ? 0 : u.quizCount));

            var actions = document.createElement('td');
            var isAdmin = u.username === ADMIN_USER;
            // the admin account can be neither renamed nor deactivated (also refused by the server)
            var rename = button('Renommer', '', function() { renameUser(u.username); });
            var password = button('Mot de passe', 'btnSecondary', function() { changePassword(u.username); });
            var toggle = button(Number(u.active) === 1 ? 'Désactiver' : 'Activer', 'btnSecondary',
                function() { setUserActive(u.username, Number(u.active) === 1 ? 0 : 1); });
            if (isAdmin) {
                rename.disabled = true;
                toggle.disabled = true;
            }
            actions.appendChild(rename);
            actions.appendChild(password);
            actions.appendChild(toggle);
            row.appendChild(actions);
            body.appendChild(row);

            var option = document.createElement('option');
            option.value = u.username;
            option.textContent = u.username;
            select.appendChild(option);
        });

        if (selected && users.some(function(u) { return u.username === selected; })) select.value = selected;
        return loadQuizzes();
    }).catch(fail);
}

function renameUser(oldName) {
    var newName = window.prompt('Nouveau nom du compte', oldName);
    if (!newName || newName.trim() === oldName) return;
    api('/api/updateDbUserName', {method: 'POST', body: {oldUserName: oldName, newUserName: newName}}).then(function(data) {
        if (data.changes === 1) {
            showMessage('Compte renommé : ' + oldName + ' devient ' + newName.trim() + ' (ses quiz le suivent).');
            return loadUsers(false);
        }
        showMessage(data.err || 'Le compte n\'a pas été renommé.', true);
    }).catch(fail);
}

function changePassword(username) {
    var password = window.prompt('Nouveau mot de passe pour ' + username, '');
    if (!password) return; // cancelled or empty
    api('/api/updateUserPassword', {method: 'POST', body: {username: username, password: password}}).then(function(data) {
        if (data.changes === 1) showMessage('Mot de passe changé pour ' + username + '.');
        else showMessage(data.err || 'Le mot de passe n\'a pas été changé.', true);
    }).catch(fail);
}

function setUserActive(username, active) {
    api('/api/updateUserActive', {method: 'POST', body: {userName: username, active: active}}).then(function(data) {
        if (data.changes === 1) {
            showMessage('Compte ' + username + (active ? ' activé.' : ' désactivé.'));
            return loadUsers(true);
        }
        showMessage(data.err || 'Le compte n\'a pas été modifié.', true);
    }).catch(fail);
}

/* ---------- Quiz d'un compte ---------- */

function loadQuizzes() {
    var username = document.getElementById('quizUser').value;
    var body = document.getElementById('userQuizzes');
    body.textContent = '';
    if (!username) return Promise.resolve();
    return api('/api/users/' + encodeURIComponent(username) + '/games').then(function(quizzes) {
        if (quizzes.length === 0) {
            var empty = document.createElement('tr');
            var td = cell(empty, 'Aucun quiz pour ce compte.');
            td.colSpan = 6;
            body.appendChild(empty);
            return;
        }
        quizzes.forEach(function(q) {
            var row = document.createElement('tr');
            var active = Number(q.active) === 1;
            if (!active) row.className = 'rowInactive';
            cell(row, String(q.id));
            cell(row, q.name);
            cell(row, q.description);
            cell(row, String(q.questions));
            cell(row, active ? 'Actif' : 'Supprimé');
            var td = document.createElement('td');
            // id and active are sent as JSON numbers
            td.appendChild(button(active ? 'Désactiver' : 'Réactiver', active ? 'btnDanger' : '',
                function() { setQuizActive(Number(q.id), active ? 0 : 1); }));
            row.appendChild(td);
            body.appendChild(row);
        });
    }).catch(fail);
}

function setQuizActive(id, active) {
    api('/api/updateGameActive', {method: 'POST', body: {id: id, active: active}}).then(function(data) {
        if (data.changes === 1) {
            showMessage('Quiz ' + id + (active ? ' réactivé.' : ' désactivé.'));
            return loadUsers(true);
        }
        showMessage(data.err || 'Le quiz n\'a pas été modifié.', true);
    }).catch(fail);
}

/* ---------- Logs ---------- */

function loadLog() {
    var lines = document.getElementById('logLines');
    var info = document.getElementById('logInfo');
    return fetch('/api/log', {headers: {'X-Requested-With': 'fetch'}, credentials: 'same-origin'}).then(function(response) {
        if (response.status === 401 || response.status === 403) {
            window.location.reload();
            return null;
        }
        return response.json().catch(function() { return {}; }).then(function(data) {
            if (!response.ok || !data.ok) {
                lines.textContent = '';
                info.textContent = data.message || 'Aucun log disponible.';
                return;
            }
            lines.textContent = data.lines.join('\n');
            info.textContent = data.lines.length + ' dernières lignes' + (data.truncated ? ' (log tronqué)' : '') + '.';
            lines.scrollTop = lines.scrollHeight;
        });
    }).catch(fail);
}

function emptyLog() {
    if (!window.confirm('Vider le fichier de log ?')) return;
    api('/initlog', {method: 'POST'}).then(function(data) {
        showMessage(data.message || 'Log vidé.');
        return loadLog();
    }).catch(function(error) {
        fail(error);
        loadLog();
    });
}

/* ---------- Données ---------- */

function truncateTables() {
    var answer = window.prompt('Supprimer TOUS les scores, quiz et questions ? C\'est irréversible.\nTapez ' + TRUNCATE_WORD + ' pour confirmer.', '');
    if (answer !== TRUNCATE_WORD) {
        if (answer !== null) showMessage('Vidange annulée : mot de confirmation incorrect.', true);
        return;
    }
    api('/truncate', {method: 'POST'}).then(function(data) {
        showMessage(data.message || 'Tables vidées.');
        return loadUsers(true);
    }).catch(fail);
}

/* ---------- Démarrage ---------- */

function showAccount() {
    api('/whoami').then(function(data) {
        document.getElementById('accountName').textContent = 'Connecté : ' + data.user;
    }).catch(function() {});
}

document.getElementById('quizUser').addEventListener('change', loadQuizzes);
document.getElementById('refreshLog').addEventListener('click', loadLog);
document.getElementById('initlog').addEventListener('click', emptyLog);
document.getElementById('truncate').addEventListener('click', truncateTables);

showAccount();
loadUsers(false);
loadLog();
