// addQuestion
// updateDatabase
// cancelQuiz
const colors = ['#4CAF50', '#f94a1e', '#3399ff', '#ff9933'];

var socket = io();
var questionNum = 1; //Starts at two because question 1 is already present

function updateDatabase(){
	console.log("quizzCreator.js::updateDatabase");
    var questions = [];
    var name = document.getElementById('name').value;
    let description = document.getElementById('desc').value;

    // on recupere l'auteur du quizz genéré par le template pug
    let author = document.getElementById('author').textContent;

    for(var i = 1; i <= questionNum; i++){
        var question = document.getElementById('q' + i).value;
        var answer1 = document.getElementById(i + 'a1').value;
        var answer2 = document.getElementById(i + 'a2').value;
        var answer3 = document.getElementById(i + 'a3').value;
        var answer4 = document.getElementById(i + 'a4').value;
        var correct = document.getElementById('correct' + i).value;
        var answers = [answer1, answer2, answer3, answer4];



        let timeToAnswer = document.getElementById('t' + i).value;
        let bonus = document.getElementById('b' + i).value;
        let points = document.getElementById('p' + i).value;

        //let ordre = document.getElementById('p' + i).value;
		
        //questions.push({"question": question, "answers": answers, "correct": correct, "timeToAnswer":timeToAnswer, "points":points, "bonus":bonus});
        questions.push({"question": question, "answer1": answer1, "answer2": answer2, "answer3": answer3, "answer4": answer4, "correct": correct, "time":timeToAnswer, "points":points, "morepoints":bonus});


        // 'INSERT INTO `kahootquestions` (`quizz_id`, `question`, `answer1`, `answer2`, `answer3`, `answer4`, `correct`, `time`, `morepoints`, `points`, `ordre`)
        // VALUES (:quizz_id, :question, :answer1, :answer2, :answer3, :answer4, :correct, :time, :morepoints, :points, :ordre) ;'
    }
    // pourquoi repasser les réponses ?
	//let quiz = {id: 0, "name": name, "questions": questions, "answer1": answer1, "answer2": answer2, "answer3": answer3, "answer4": answer4};
    let quiz = {id: 0, "name": name, "description": description  ,"questions": questions, "author": author};
	socket.emit('newQuiz', quiz); // newQuiz dans app.js 
}

function addQuestion(){ 
	console.log("quizzCreator.js::addQuestion");
    questionNum += 1;
    
    var questionsDiv = document.getElementById('allQuestions');
    
    var newQuestionDiv = document.createElement("div");
    newQuestionDiv.setAttribute('id', String(questionNum));//Sets class of div
    newQuestionDiv.dataset.operation = "insert";
    newQuestionDiv.dataset.id = "-1";
    newQuestionDiv.classList.add('question-field');
    newQuestionDiv.style.backgroundColor = questionColor(questionNum);

    //let newRowDiv = document.createElement('div');
    //newRowDiv.classList.add('row');

    let newRowDiv1 = document.createElement('div');
    newRowDiv1.classList.add('row');

    let newRowDiv2 = document.createElement('div');
    newRowDiv2.classList.add('row');
    let newRowDiv3 = document.createElement('div');
    newRowDiv3.classList.add('row');
    let newRowDiv4 = document.createElement('div');
    newRowDiv4.classList.add('row');
    let newRowDiv5 = document.createElement('div');
    newRowDiv5.classList.add('row');

    let newColumn50Div = document.createElement('div');
    newColumn50Div.classList.add('column');
    newColumn50Div.classList.add('column50');

    let newColumn50Div20 = document.createElement('div');
    newColumn50Div20.classList.add('column');
    newColumn50Div20.classList.add('column50');

    let newColumn50Div21 = document.createElement('div');
    newColumn50Div21.classList.add('column');
    newColumn50Div21.classList.add('column50');

    let newColumn50Div30 = document.createElement('div');
    newColumn50Div30.classList.add('column');
    newColumn50Div30.classList.add('column50');

    let newColumn50Div31 = document.createElement('div');
    newColumn50Div31.classList.add('column');
    newColumn50Div31.classList.add('column50');

    let newColumn50Div40 = document.createElement('div');
    newColumn50Div40.classList.add('column');
    newColumn50Div40.classList.add('column50');

    let newColumn50Div41 = document.createElement('div');
    newColumn50Div41.classList.add('column');
    newColumn50Div41.classList.add('column50');

    let newColumn50Div50 = document.createElement('div');
    newColumn50Div50.classList.add('column');
    newColumn50Div50.classList.add('column50');

    let newColumn50Div51 = document.createElement('div');
    newColumn50Div51.classList.add('column');
    newColumn50Div51.classList.add('column50');

    let newColumn100Div = document.createElement('div');
    newColumn100Div.classList.add('column');
    newColumn100Div.classList.add('column100');

    var questionLabel = document.createElement('label');
    var questionField = document.createElement('input');
    
    var answer1Label = document.createElement('label');
    var answer1Field = document.createElement('input');
    
    var answer2Label = document.createElement('label');
    var answer2Field = document.createElement('input');
    
    var answer3Label = document.createElement('label');
    var answer3Field = document.createElement('input');
    
    var answer4Label = document.createElement('label');
    var answer4Field = document.createElement('input');
    
    var correctLabel = document.createElement('label');
    var correctField = document.createElement('input');
    
    let timeLabel = document.createElement('label');
    let timeField = document.createElement('input');

    timeLabel.innerHTML = "Délai : ";
    timeLabel.setAttribute('for', 't' + String(questionNum) );
    timeField.setAttribute('id', 't' + String(questionNum) );
    timeField.setAttribute('type', 'number');
    timeField.setAttribute('min', '5');
    timeField.setAttribute('max', '60');
    timeField.value = "20";
    timeField.classList.add('kField');

    // 5 à 60

    let pointsLabel = document.createElement('label');
    let pointsField = document.createElement('input');
    pointsLabel.innerHTML = "Points : ";
    pointsLabel.setAttribute('for', 'p' + String(questionNum) );
    pointsField.setAttribute('id', 'p' + String(questionNum) );
    pointsField.setAttribute('type', 'number');
    pointsField.value = "100";
    pointsField.classList.add('kField');

    let morePointsLabel = document.createElement('label');
    let morePointsField = document.createElement('input');
    morePointsLabel.innerHTML = "Bonus temps (0/1) : ";
    morePointsLabel.setAttribute('for','b' + String(questionNum));
    morePointsField.setAttribute('id', 'b' + String(questionNum) );
    morePointsField.setAttribute('type', 'number');
    morePointsField.setAttribute('min', '0');
    morePointsField.setAttribute('max', '1');
    morePointsField.value = "1";
    morePointsField.classList.add('kField');
    // 1 ou 0
    
    questionLabel.innerHTML = "Question " + String(questionNum) + ": ";
    questionField.classList.add('kField');
    questionField.setAttribute('id', 'q' + String(questionNum));
    questionField.setAttribute('type', 'text');
    questionField.setAttribute('style', 'flex: 2;');
    
    answer1Label.innerHTML = "Réponse 1: ";
    answer1Label.setAttribute('for',String(questionNum) + "a1");
    answer2Label.innerHTML = " Réponse 2: ";
    answer2Label.setAttribute('for',String(questionNum) + "a2");
    answer3Label.innerHTML = "Réponse 3: ";
    answer3Label.setAttribute('for',String(questionNum) + "a3");
    answer4Label.innerHTML = " Réponse 4: ";
    answer4Label.setAttribute('for',String(questionNum) + "a4");
    correctLabel.innerHTML = "Correct (1-4): ";
    correctLabel.setAttribute('for','correct' + String(questionNum));
    
    answer1Field.setAttribute('id', String(questionNum) + "a1");
    answer1Field.setAttribute('type', 'text');
    answer1Field.classList.add('kField');
    answer1Field.setAttribute('style', 'flex: 2;');
    answer2Field.setAttribute('id', String(questionNum) + "a2");
    answer2Field.setAttribute('type', 'text');
    answer2Field.classList.add('kField');
    answer2Field.setAttribute('style', 'flex: 2;');
    answer3Field.setAttribute('id', String(questionNum) + "a3");
    answer3Field.setAttribute('type', 'text');
    answer3Field.classList.add('kField');
    answer3Field.setAttribute('style', 'flex: 2;');
    answer4Field.setAttribute('id', String(questionNum) + "a4");
    answer4Field.setAttribute('type', 'text');
    answer4Field.classList.add('kField');
    answer4Field.setAttribute('style', 'flex: 2;');

    correctField.setAttribute('id', 'correct' + String(questionNum));
    correctField.setAttribute('type', 'number');
    correctField.classList.add('kField');
    
    
    
    newQuestionDiv.appendChild(newRowDiv1);
    newRowDiv1.appendChild(newColumn100Div);
    newColumn100Div.appendChild(questionLabel);
    newColumn100Div.appendChild(questionField);

    newQuestionDiv.appendChild(document.createElement('br'));

    newQuestionDiv.appendChild(newRowDiv2).appendChild(newColumn50Div20);
    newColumn50Div20.appendChild(answer1Label);
    newColumn50Div20.appendChild(answer1Field);
    newRowDiv2.appendChild(newColumn50Div21);
    newColumn50Div21.appendChild(answer2Label);
    newColumn50Div21.appendChild(answer2Field);
    newQuestionDiv.appendChild(document.createElement('br'));

    newQuestionDiv.appendChild(newRowDiv3).appendChild(newColumn50Div30);
    newColumn50Div30.appendChild(answer3Label);
    newColumn50Div30.appendChild(answer3Field);
    newRowDiv3.appendChild(newColumn50Div31);
    newColumn50Div31.appendChild(answer4Label);
    newColumn50Div31.appendChild(answer4Field);
    newQuestionDiv.appendChild(document.createElement('br'));

    newQuestionDiv.appendChild(newRowDiv4).appendChild(newColumn50Div40);
    newColumn50Div40.appendChild(correctLabel);
    newColumn50Div40.appendChild(correctField);
    newRowDiv4.appendChild(newColumn50Div41);
    newColumn50Div41.appendChild(timeLabel);
    newColumn50Div41.appendChild(timeField);
    newQuestionDiv.appendChild(document.createElement('br'));

    newQuestionDiv.appendChild(newRowDiv5).appendChild(newColumn50Div50);
    newColumn50Div50.appendChild(pointsLabel);
    newColumn50Div50.appendChild(pointsField);
    newRowDiv5.appendChild(newColumn50Div51);
    newColumn50Div51.appendChild(morePointsLabel);
    newColumn50Div51.appendChild(morePointsField);
    newColumn50Div51.appendChild(document.createElement('br'));
    newQuestionDiv.appendChild(document.createElement('br'));

    questionsDiv.appendChild(newQuestionDiv);//Adds the question div to the screen
    
    
}

//Called when user wants to exit quiz creator
function cancelQuiz(){
	console.log("quizzCreator.js::cancelQuiz");
    if (confirm("Are you sure you want to exit? All work will be DELETED!")) {
        window.location.href = "../";
    }
}

socket.on('startGameFromCreator', function(data){
    window.location.href = "../../host/?id=" + data;
});

function questionColor(n){
    let indice = n % 4 ;
    return colors[indice];
}

// the session cookie expired (long idle page): reload, the browser authenticates again (the quiz being typed is lost)
socket.on('sessionExpired', function(){
    alert('Session expirée : la page va être rechargée. Recommencez la sauvegarde.');
    window.location.reload();
});
