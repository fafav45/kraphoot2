// Quiz editor: the question form itself is in libs/quizForm.js
var socket = io();

let params = queryStringToObject(window.location.search);
let nbQuestions = 0;

socket.on('connect', function(){
    console.log('edit::connect::id=' + params.id);

    socket.emit('requestDbGame', params.id, (response) => {
        displayGame(response);
    });

    socket.emit('requestDbQuestions', params.id, (response) => {
        displayQuestions(response);
    });
});

function displayGame(data) {
    // mise à jour page (name + desc)
    const name = document.getElementById('name');
    const description = document.getElementById('desc');

    name.value = data.name;
    name.dataset.id = data.id;
    description.value = data.description;
}

function displayQuestions(data) {
    data = Array.isArray(data) ? data : [];
    nbQuestions = data.length;

    const allDiv = document.getElementById('allQuestions');
    allDiv.textContent = '';
    for (let i = 0; i < data.length; i++) {
        allDiv.appendChild(buildQuestionCard(i, data[i], 'update'));
    }
}

function addQuestion() {
    nbQuestions = appendNewQuestion(nbQuestions);
}

function updateDatabase() {
    console.log("edit.js::updateDatabase");

    const problem = validateQuiz(nbQuestions);
    if (problem) return showMessage(problem, true);
    showMessage('');

    const quiz = {
        "id": document.getElementById('name').dataset.id,
        "name": document.getElementById('name').value,
        "description": document.getElementById('desc').value,
        "questions": collectQuestions(nbQuestions)
    };

    // no double click while saving; the server answers by redirecting, and silently refuses an invalid quiz
    const saveButton = document.getElementById('saveButton');
    saveButton.disabled = true;
    setTimeout(function() { saveButton.disabled = false; }, 5000);
    socket.emit('updateQuizz', quiz);
}

socket.on('startGameFromEditor', function(data){
    window.location.href = "/host/?id=" + data;
});

//Called when user wants to exit quiz editor
function cancelQuiz(){
    console.log("edit.js::cancelQuiz");
    if (confirm("Quitter l'éditeur ? Les modifications non enregistrées seront perdues.")) {
        window.location.href = "/kptadmin";
    }
}

// the session cookie expired (long idle page): reload, the browser authenticates again (the quiz being typed is lost)
socket.on('sessionExpired', function(){
    alert('Session expirée : la page va être rechargée. Recommencez la sauvegarde.');
    window.location.reload();
});
