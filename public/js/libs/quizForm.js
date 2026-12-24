/**
 * Question form shared by the quiz editor (edit.js) and the quiz creator (quizCreator.js).
 * Element ids read by collectQuestions(): q<i> (text), <i>a1..<i>a4 (answers), t<i> (time), p<i> (points),
 * o<i> (order), a<i> (active), b<i> (time bonus); the correct answers are the checked ".correctBox" of the card #<i>.
 * Page requirements: #name, #desc (quiz), #allQuestions, #editorMessage.
 */
const colors = ['#4CAF50', '#f94a1e', '#3399ff', '#ff9933'];

function questionColor(n){
    return colors[n % 4];
}

function showMessage(text, isError) {
    const box = document.getElementById('editorMessage');
    box.textContent = text || '';
    box.className = 'editorMessage' + (isError ? ' error' : '');
    box.style.display = text ? 'block' : 'none';
    if (text) box.scrollIntoView({behavior: 'smooth', block: 'center'});
}

// "13" or 13 -> ['1', '3'] (the correct answers are stored as the digits of their numbers)
function correctToList(correct) {
    return String(correct === undefined || correct === null ? '' : correct).match(/[1-4]/g) || [];
}

function makeElement(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
}

// label + checkbox, e.g. "Bonne réponse"
function makeCheckbox(id, labelText, checked) {
    const label = makeElement('label', 'checkLabel');
    label.setAttribute('for', id);
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.id = id;
    box.checked = !!checked;
    label.appendChild(box);
    label.appendChild(document.createTextNode(labelText));
    return {label: label, box: box};
}

function makeNumberField(id, labelText, value, min, max) {
    const wrapper = makeElement('div', 'settingField');
    const label = makeElement('label', '', labelText);
    label.setAttribute('for', id);
    const input = document.createElement('input');
    input.type = 'number';
    input.id = id;
    input.className = 'numberInput';
    input.min = String(min);
    input.max = String(max);
    input.value = String(value);
    wrapper.appendChild(label);
    wrapper.appendChild(input);
    return wrapper;
}

/*
 * One question card.
 * question = database row {question_id, question, answer1..4, correct, time, points, morepoints, active} or null (new question)
 * operation = 'update' (existing question) or 'insert'
 */
function buildQuestionCard(i, question, operation) {
    const isNew = !question;
    const q = question || {question_id: -1, question: '', answer1: '', answer2: '', answer3: '', answer4: '',
        correct: '', time: 20, points: 100, morepoints: 1, active: 1};
    const correct = correctToList(q.correct);

    const card = makeElement('section', 'editorCard questionCard');
    card.id = String(i);
    card.dataset.id = String(q.question_id);
    card.dataset.operation = operation;
    card.style.borderLeftColor = questionColor(i);

    // header: number, badge, "active" box
    const header = makeElement('div', 'cardHeader');
    const title = makeElement('span', 'qNumber', 'Question ' + (i + 1));
    if (isNew) title.appendChild(makeElement('span', 'qBadge', 'Nouvelle'));
    else title.title = 'id=' + q.question_id;
    header.appendChild(title);
    const active = makeCheckbox('a' + i, 'Active (décochez pour supprimer)', Number(q.active) !== 0);
    active.box.addEventListener('change', function() { card.classList.toggle('inactive', !active.box.checked); });
    card.classList.toggle('inactive', !active.box.checked);
    header.appendChild(active.label);
    card.appendChild(header);

    // question text
    const text = document.createElement('input');
    text.type = 'text';
    text.id = 'q' + i;
    text.className = 'textInput questionText';
    text.maxLength = 1000;
    text.placeholder = 'Intitulé de la question';
    text.value = q.question;
    card.appendChild(text);

    // 4 answers, each with its "correct" box
    const grid = makeElement('div', 'answersGrid');
    for (let n = 1; n <= 4; n++) {
        const box = makeElement('div', 'answerBox');
        box.style.borderLeftColor = colors[n - 1];

        const answer = document.createElement('input');
        answer.type = 'text';
        answer.id = i + 'a' + n;
        answer.className = 'textInput';
        answer.maxLength = 500;
        answer.placeholder = 'Réponse ' + n;
        answer.value = q['answer' + n];
        box.appendChild(answer);

        const isCorrect = makeCheckbox('c' + i + '_' + n, 'Bonne réponse', correct.indexOf(String(n)) !== -1);
        isCorrect.box.className = 'correctBox';
        isCorrect.box.value = String(n);
        isCorrect.box.addEventListener('change', function() { box.classList.toggle('isCorrect', isCorrect.box.checked); });
        box.classList.toggle('isCorrect', isCorrect.box.checked);
        box.appendChild(isCorrect.label);

        grid.appendChild(box);
    }
    card.appendChild(grid);

    // settings; the order is numbered 10, 20, 30... (the questions come sorted by order)
    const settings = makeElement('div', 'settingsRow');
    settings.appendChild(makeNumberField('t' + i, 'Délai (secondes)', q.time, 1, 600));
    settings.appendChild(makeNumberField('p' + i, 'Points', q.points, 0, 100000));
    settings.appendChild(makeNumberField('o' + i, 'Ordre', (i + 1) * 10, 1, 1000000));
    const bonus = makeElement('div', 'settingField');
    bonus.appendChild(makeCheckbox('b' + i, 'Bonus de temps', Number(q.morepoints) === 1).label);
    settings.appendChild(bonus);
    card.appendChild(settings);

    // picture: only once the question exists in the database (it has no id before the quiz is saved)
    if (isNew || !Number.isInteger(Number(q.quizz_id)) || !Number.isInteger(Number(q.question_id))) {
        card.appendChild(makeElement('div', 'pictureHint', 'Une image pourra être ajoutée à cette question après l\'enregistrement du quiz.'));
    } else {
        card.appendChild(buildPictureBlock(Number(q.quizz_id), Number(q.question_id)));
    }

    return card;
}

/*
 * Picture of an existing question: the file public/pictures/<quizId>_<questionId>.png (no database column).
 * It is sent / removed immediately (it does not wait for "Enregistrer"), with fetch + the X-Requested-With header.
 */
// Reads the answer of /uploadFileAction or /deleteQuestionPicture: {ok, message}. When the server answers with something
// else than JSON (login page, "cross-origin refused", proxy error), the HTTP status explains what happened.
function readPictureAnswer(response) {
    return response.json().catch(function() { return {}; }).then(function(data) {
        if (typeof data.ok === 'boolean') return data;
        let message = 'Erreur du serveur (' + response.status + ').';
        if (response.status === 401) message = 'Session expirée : rechargez la page (F5) puis réessayez.';
        else if (response.status === 403) message = 'Requête refusée par le serveur (origine non reconnue).';
        else if (response.status === 413) message = 'Image trop volumineuse.';
        return {ok: false, message: message};
    });
}

function buildPictureBlock(quizId, questionId) {
    const block = makeElement('div', 'pictureBlock');
    const preview = document.createElement('img');
    preview.className = 'picturePreview';
    preview.alt = 'Image de la question';
    preview.style.display = 'none';
    const status = makeElement('span', 'pictureStatus');
    const file = document.createElement('input');
    file.type = 'file';
    file.accept = 'image/png, image/jpeg';
    file.style.display = 'none';

    const choose = makeElement('button', 'editorBtn secondary small', 'Choisir une image');
    choose.type = 'button';
    const remove = makeElement('button', 'editorBtn danger small', 'Retirer l\'image');
    remove.type = 'button';
    remove.style.display = 'none';

    const url = '/pictures/' + quizId + '_' + questionId + '.png';
    function refresh() { preview.src = url + '?v=' + Date.now(); } // the picture may have changed: skip the browser cache
    preview.addEventListener('load', function() { preview.style.display = ''; remove.style.display = ''; });
    preview.addEventListener('error', function() { preview.style.display = 'none'; remove.style.display = 'none'; });

    choose.addEventListener('click', function() { file.click(); });
    file.addEventListener('change', function() {
        if (!file.files || file.files.length === 0) return;
        const form = new FormData();
        form.append('quizId', String(quizId));
        form.append('questionId', String(questionId));
        form.append('filetoupload', file.files[0]);
        status.textContent = 'Envoi en cours...';
        fetch('/uploadFileAction', {method: 'POST', body: form, headers: {'X-Requested-With': 'fetch'}, credentials: 'same-origin'})
            .then(readPictureAnswer)
            .then(function(data) {
                status.textContent = data.ok ? 'Image enregistrée.' : (data.message || 'Échec de l\'envoi.');
                if (data.ok) refresh();
            })
            .catch(function() { status.textContent = 'Envoi interrompu (connexion coupée : image trop volumineuse, max 5 Mo ?).'; })
            .then(function() { file.value = ''; });
    });
    remove.addEventListener('click', function() {
        if (!window.confirm('Retirer l\'image de cette question ?')) return;
        fetch('/deleteQuestionPicture', {
            method: 'POST', credentials: 'same-origin',
            headers: {'X-Requested-With': 'fetch', 'Content-Type': 'application/json'},
            body: JSON.stringify({quizId: quizId, questionId: questionId})
        }).then(readPictureAnswer)
            .then(function(data) {
                status.textContent = data.ok ? 'Image retirée.' : (data.message || 'Échec.');
                if (data.ok) { preview.style.display = 'none'; remove.style.display = 'none'; }
            })
            .catch(function() { status.textContent = 'Échec.'; });
    });

    block.appendChild(preview);
    const actions = makeElement('div', 'pictureActions');
    actions.appendChild(choose);
    actions.appendChild(remove);
    actions.appendChild(status);
    actions.appendChild(file);
    block.appendChild(actions);
    refresh();
    return block;
}

// adds an empty question card at the end of #allQuestions; returns the new number of questions
function appendNewQuestion(count) {
    const card = buildQuestionCard(count, null, 'insert');
    document.getElementById('allQuestions').appendChild(card);
    card.scrollIntoView({behavior: 'smooth', block: 'start'});
    card.querySelector('.questionText').focus();
    return count + 1;
}

// returns a message if something is wrong (the server silently refuses an invalid quiz), or '' if the quiz can be sent
function validateQuiz(count) {
    if (!document.getElementById('name').value.trim()) {
        document.getElementById('name').focus();
        return 'Le titre du quiz est obligatoire.';
    }
    if (count === 0) return 'Ajoutez au moins une question.';
    for (let i = 0; i < count; i++) {
        const label = 'Question ' + (i + 1) + ' : ';
        const text = document.getElementById('q' + i);
        if (!text.value.trim()) {
            text.focus();
            return label + 'l\'intitulé est obligatoire.';
        }
        const card = document.getElementById(String(i));
        const checked = card.querySelectorAll('.correctBox:checked');
        if (checked.length === 0) {
            text.focus();
            return label + 'cochez au moins une bonne réponse.';
        }
        for (let k = 0; k < checked.length; k++) {
            const answer = document.getElementById(i + 'a' + checked[k].value);
            if (!answer.value.trim()) {
                answer.focus();
                return label + 'la réponse ' + checked[k].value + ' est cochée mais vide.';
            }
        }
        const numbers = card.querySelectorAll('.numberInput');
        for (let k = 0; k < numbers.length; k++) {
            if (!numbers[k].checkValidity()) {
                numbers[k].focus();
                return label + 'valeur numérique invalide (' + numbers[k].min + ' à ' + numbers[k].max + ').';
            }
        }
    }
    return '';
}

// the questions in the format expected by the server events newQuiz and updateQuizz
function collectQuestions(count) {
    const questions = [];
    for (let i = 0; i < count; i++) {
        const card = document.getElementById(String(i));
        questions.push({
            "id": card.dataset.id,
            "operation": card.dataset.operation,
            "question": document.getElementById('q' + i).value,
            "answers": [1, 2, 3, 4].map((n) => document.getElementById(i + 'a' + n).value),
            "correct": Array.from(card.querySelectorAll('.correctBox:checked')).map((box) => box.value).join(','),
            "timeToAnswer": document.getElementById('t' + i).value,
            "points": document.getElementById('p' + i).value,
            "bonus": document.getElementById('b' + i).checked ? 1 : 0,
            "active": document.getElementById('a' + i).checked ? 1 : 0,
            "ordre": document.getElementById('o' + i).value
        });
    }
    return questions;
}
