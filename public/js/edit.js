var socket = io(); 
const colors = ['#4CAF50', '#f94a1e', '#3399ff', '#ff9933'];

let params = queryStringToObject(window.location.search);
console.log("paramètres:");
console.dir(params);
let nbQuestions = 0;

socket.on('connect', function(){
    console.log('edit::connect::id=' + params.id);

    socket.emit('requestDbGame', params.id, (response) => {
        console.log('edit::requestDbGame callback');
        console.log(response.id + " / " + response.name);
        displayGame(response);
    });
    
    //socket.emit('requestDbQuestions', params.id);
    socket.emit('requestDbQuestions', params.id, (response) => {
        console.log('edit::requestDbQuestions callback');
        displayQuestions(response);
    });
});

function displayGame(data) {
    console.log('edit::fn displayGame/data');

    // mise à jour page (name + desc)
    const name = document.getElementById('name');
    const description = document.getElementById('desc');

    name.value = data.name;
    name.dataset.id = data.id;
    description.value = data.description;
};

function displayQuestions(data) {
    console.log('edit::fn displayQuestions/data');
    nbQuestions = data.length;
    console.log(nbQuestions);

    let questionNum = 0;
    const allDiv = document.getElementById('allQuestions'); // questionsDiv

    // debut boucle data.length
    let tab = 10;
    for(let i = 0; i < data.length; i++){
        let id = data[i].question_id;
        console.log(id + ' / ' + data[i].question);

        // mise à jour page, allQuestions
    
        let newQuestionDiv = document.createElement("div"); // newQuestionDiv
        newQuestionDiv.dataset.id = id;
        newQuestionDiv.dataset.operation = "update";
        newQuestionDiv.classList.add('question-field');
        newQuestionDiv.setAttribute('id', String(questionNum) );
        newQuestionDiv.style.backgroundColor = questionColor(questionNum);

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
        let newRowDiv6 = document.createElement('div');
        newRowDiv6.classList.add('row');

        let newColumn50Div = document.createElement('div');
        newColumn50Div.classList.add('column');
        newColumn50Div.classList.add('column50');

        let newColumn60Div = document.createElement('div');
        newColumn60Div.classList.add('column');
        newColumn60Div.classList.add('column50');

        let newColumn60Div1 = document.createElement('div');
        let newColumn60Div2 = document.createElement('div');
        newColumn60Div1.classList.add('column');
        newColumn60Div1.classList.add('column50');
        newColumn60Div2.classList.add('column');
        newColumn60Div2.classList.add('column50');
    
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

        let questionLabel = document.createElement('label');
        let questionField = document.createElement('input');
        questionField.value = data[i].question;

        var answer1Label = document.createElement('label');
        var answer1Field = document.createElement('input');
        answer1Field.value = data[i].answer1;
        
        let answer2Label = document.createElement('label');
        let answer2Field = document.createElement('input');
        answer2Field.value = data[i].answer2;
        
        let answer3Label = document.createElement('label');
        let answer3Field = document.createElement('input');
        answer3Field.value = data[i].answer3;
    
        let answer4Label = document.createElement('label');
        let answer4Field = document.createElement('input');
        answer4Field.value = data[i].answer4;
        
        let correctLabel = document.createElement('label');
        let correctField = document.createElement('input');

        let timeLabel = document.createElement('label');
        let timeField = document.createElement('input');

        let activeLabel = document.createElement('label');
        let activeField = document.createElement('input');
        activeLabel.innerHTML = "Actif : ";
        activeLabel.setAttribute('for', 'a' + String(questionNum) );
        activeField.setAttribute('id', 'a' + String(questionNum) );
        activeField.setAttribute('type', 'number');
        activeField.classList.add('kField');
        activeField.setAttribute('min', '0');
        activeField.setAttribute('max', '2');

        let orderLabel = document.createElement('label');
        let orderField = document.createElement('input');   
        orderLabel.innerHTML = "Ordre : ";
        orderLabel.setAttribute('for', 'o' + String(questionNum) );
        orderField.setAttribute('id', 'o' + String(questionNum) );  
        orderField.setAttribute('type', 'number');
        orderField.classList.add('kField');
        orderField.setAttribute('min', '1');
        orderField.setAttribute('max', '999');

        timeLabel.innerHTML = "Délai : ";
        timeLabel.setAttribute('for', 't' + String(questionNum) );
        timeField.setAttribute('id', 't' + String(questionNum) );
        timeField.setAttribute('type', 'number');
        timeField.setAttribute('min', '5');
        timeField.setAttribute('max', '60');
        timeField.classList.add('kField');

        let pointsLabel = document.createElement('label');
        let pointsField = document.createElement('input');
        pointsLabel.innerHTML = "Points : ";
        pointsLabel.setAttribute('for', 'p' + String(questionNum) );

        pointsField.setAttribute('id', 'p' + String(questionNum) );
        pointsField.setAttribute('type', 'number');
        pointsField.classList.add('kField');

        let morePointsLabel = document.createElement('label');
        let morePointsField = document.createElement('input');

        morePointsLabel.innerHTML = "Bonus temps (0/1) : ";
        morePointsLabel.setAttribute('for','b' + String(questionNum));

        morePointsField.setAttribute('id', 'b' + String(questionNum) );
        morePointsField.setAttribute('type', 'number');
        morePointsField.setAttribute('min', '0');
        morePointsField.setAttribute('max', '1');
        morePointsField.classList.add('kField');
        
        questionLabel.innerHTML = "Question " + String(questionNum+1) + ": ";
        questionLabel.setAttribute('for','q' + String(questionNum));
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

        newQuestionDiv.appendChild(newRowDiv6).appendChild(newColumn60Div1);
        newColumn60Div1.appendChild(activeLabel);
        newColumn60Div1.appendChild(activeField);
        newRowDiv6.appendChild(newColumn60Div2);
        newColumn60Div2.appendChild(orderLabel);
        newColumn60Div2.appendChild(orderField);

        allDiv.appendChild(document.createElement('br'));//Creates a break between each question
        allDiv.appendChild(newQuestionDiv);//Adds the question div to the screen

        timeField.value = data[i].time;
        pointsField.value = data[i].points;
        morePointsField.value = data[i].morepoints;
        correctField.value = data[i].correct;
        activeField.value = data[i].active;
        questionLabel.setAttribute('title', 'id=' + id);
        //orderField.value = data[i].ordre;
        orderField.value = tab;

        questionNum += 1 ;
        tab += 10;
    } // end for
};

function updateDatabase() {
    console.log("edit.js::updateDatabase");
    var questions = [];
    let name = document.getElementById('name').value;
    let quiz_id = document.getElementById('name').dataset.id;
    let description = document.getElementById('desc').value;

    for(var i = 0; i < nbQuestions; i++){
        console.log(i);
        let id = document.getElementById(i).dataset.id ;
        let op = document.getElementById(i).dataset.operation ;
        let question = document.getElementById('q' + i).value;
        let answer1 = document.getElementById(i + 'a1').value;
        let answer2 = document.getElementById(i + 'a2').value;
        let answer3 = document.getElementById(i + 'a3').value;
        let answer4 = document.getElementById(i + 'a4').value;
        let correct = document.getElementById('correct' + i).value;
        let answers = [answer1, answer2, answer3, answer4];
        let timeToAnswer = document.getElementById('t' + i).value;
        let bonus = document.getElementById('b' + i).value;
        let points = document.getElementById('p' + i).value;
        let active = document.getElementById('a' + i).value;
        let ordre = document.getElementById('o' + i).value;
        questions.push({"id": id, "question": question, "operation": op, "answers": answers, "correct": correct, "timeToAnswer": timeToAnswer, "points": points, "bonus": bonus, "active": active, "ordre": ordre});
    }
    let quiz = {"id": quiz_id, "name": name, "description": description  ,"questions": questions};
    console.log(quiz); 

    // envoyer quiz via socket.emit
    console.log('emit updateQuizz'); 
    socket.emit('updateQuizz', quiz); 
};

function addQuestion(){ 
    console.log("edit.js::addQuestion");
    nbQuestions +=1;
    questionNum = nbQuestions-1;

    var questionsDiv = document.getElementById('allQuestions');
    var newQuestionDiv = document.createElement("div");

    newQuestionDiv.dataset.id = "-1";
    newQuestionDiv.setAttribute('id', String(questionNum) );
    newQuestionDiv.dataset.operation = "insert";
    newQuestionDiv.classList.add('question-field');
    newQuestionDiv.style.backgroundColor = questionColor(questionNum);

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
    let newRowDiv6 = document.createElement('div');
    newRowDiv6.classList.add('row');

    let newColumn50Div = document.createElement('div');
    newColumn50Div.classList.add('column');
    newColumn50Div.classList.add('column50');

    let newColumn60Div = document.createElement('div');
    newColumn60Div.classList.add('column');
    newColumn60Div.classList.add('column50');

    let newColumn60Div1 = document.createElement('div');
    let newColumn60Div2 = document.createElement('div');
    newColumn60Div1.classList.add('column');
    newColumn60Div1.classList.add('column50');
    newColumn60Div2.classList.add('column');
    newColumn60Div2.classList.add('column50');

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

    let activeLabel = document.createElement('label');
    let activeField = document.createElement('input');

    activeLabel.innerHTML = "Actif : ";
    activeLabel.setAttribute('for', 'a' + String(questionNum) );
    activeField.setAttribute('id', 'a' + String(questionNum) );
    activeField.setAttribute('type', 'number');
    activeField.classList.add('kField');
    activeField.setAttribute('min', '0');
    activeField.setAttribute('max', '1');
    activeField.value = "1";

    let orderLabel = document.createElement('label');
    let orderField = document.createElement('input');   
    orderLabel.innerHTML = "Ordre : ";
    orderLabel.setAttribute('for', 'o' + String(questionNum) );
    orderField.setAttribute('id', 'o' + String(questionNum) );  
    orderField.setAttribute('type', 'number');
    orderField.classList.add('kField');
    orderField.setAttribute('min', '1');
    orderField.setAttribute('max', '999');

    timeLabel.innerHTML = "Délai : ";
    timeLabel.setAttribute('for', 't' + String(questionNum) );
    timeField.setAttribute('id', 't' + String(questionNum) );
    timeField.setAttribute('type', 'number');
    timeField.setAttribute('min', '5');
    timeField.setAttribute('max', '60');
    timeField.value = "20";
    timeField.classList.add('kField');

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
    
    questionLabel.innerHTML = "Question " + String(questionNum) + ": ";
    questionField.classList.add('kField');
    questionField.setAttribute('id', 'q' + String(questionNum));
    questionField.setAttribute('type', 'text');
    questionField.setAttribute('style', 'flex: 2;');
    
    
    answer1Label.innerHTML = "Réponse 1: ";
    answer2Label.innerHTML = "Réponse 2: ";
    answer3Label.innerHTML = "Réponse 3: ";
    answer4Label.innerHTML = "Réponse 4: ";
    correctLabel.innerHTML = "Correct (1-4): ";
    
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
    
    newQuestionDiv.setAttribute('id', String(questionNum));//Sets class of div
    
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

    newQuestionDiv.appendChild(newRowDiv6).appendChild(newColumn60Div1);
    newColumn60Div1.appendChild(activeLabel);
    newColumn60Div1.appendChild(activeField);
    newRowDiv6.appendChild(newColumn60Div2);
    newColumn60Div2.appendChild(orderLabel);
    newColumn60Div2.appendChild(orderField);
    orderField.value = nbQuestions*10;

    questionsDiv.appendChild(document.createElement('br'));//Creates a break between each question
    questionsDiv.appendChild(newQuestionDiv);//Adds the question div to the screen
}

socket.on('startGameFromEditor', function(data){
    window.location.href = "../../host/?id=" + data;
});

//Called when user wants to exit quiz editor 
function cancelQuiz(){
    console.log("edit.js::cancelQuiz");
    if (confirm("Are you sure you want to exit? All work will be DELETED!")) {
        window.location.href = "../";
    }
}

function questionColor(n){
    let indice = n % 4 ;
    return colors[indice];
}

// the session cookie expired (long idle page): reload, the browser authenticates again (the quiz being typed is lost)
socket.on('sessionExpired', function(){
    alert('Session expirée : la page va être rechargée. Recommencez la sauvegarde.');
    window.location.reload();
});
