// Quiz creator: the question form itself is in libs/quizForm.js
// (this script is also loaded by user_create.html, which has no quiz form: the form is built only if it is there)
var socket = io();
var nbQuestions = 0;

if (document.getElementById('allQuestions')) {
    nbQuestions = appendNewQuestion(0);
    document.getElementById('name').focus();
}

function addQuestion() {
    nbQuestions = appendNewQuestion(nbQuestions);
}

function updateDatabase() {
    console.log("quizzCreator.js::updateDatabase");

    const problem = validateQuiz(nbQuestions);
    if (problem) return showMessage(problem, true);
    showMessage('');

    // the author is the logged-in user: the server ignores any author sent by the browser
    const quiz = {
        "id": 0,
        "name": document.getElementById('name').value,
        "description": document.getElementById('desc').value,
        "questions": collectQuestions(nbQuestions)
    };

    // no double click while saving; the server answers by redirecting, and silently refuses an invalid quiz
    const saveButton = document.getElementById('saveButton');
    saveButton.disabled = true;
    setTimeout(function() { saveButton.disabled = false; }, 5000);
    socket.emit('newQuiz', quiz);
}

//Called when user wants to exit quiz creator
function cancelQuiz(){
    console.log("quizzCreator.js::cancelQuiz");
    if (confirm("Quitter la création ? Le quiz non enregistré sera perdu.")) {
        window.location.href = "/kptadmin";
    }
}

socket.on('startGameFromCreator', function(data){
    window.location.href = "/host/?id=" + data;
});

// the session cookie expired (long idle page): reload, the browser authenticates again (the quiz being typed is lost)
socket.on('sessionExpired', function(){
    alert('Session expirée : la page va être rechargée. Recommencez la sauvegarde.');
    window.location.reload();
});
