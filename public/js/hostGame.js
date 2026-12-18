/*
Node JS pour le presentateur
*/

var socket = io();

let params = queryStringToObject(window.location.search);

let timer;

let time = 5; // init compte à rebour (décroit pendant le process)
let questionTime = 5; // init temps question (ne bouge pas pendant la question)

// When host connects to server
socket.on('connect', function() {
    console.log("HostGame.js::on connect"); // coté client, faire F12
    //Tell server that it is host connection from game view
    socket.emit('host-join-game', params);
});

socket.on('noGameFound', function(){
console.log("HostGame.js::on noGameFound");
   window.location.href = '../../';//Redirect user to 'join game' page
});

socket.on('gameQuestions', function(data){ 
    socket.emit('serverLog','hostGame','gameQuestions');
    // on vient de app.js
    // data contient : q1: question, a1: answer1, a2, a3, a4, correct, playersInGame, time: timeToAnswer
	console.log("hostGame.js::on gameQuestions");
	console.log(data);
/*
a1: "Un dictionnaire"
a2: "Une table nommée"
a3: "Une collection"
a4: "Un endroit pour ranger ses livres"
correct: 3
playersInGame: 1
playersAnswered: 0
q1: "Qu'est-ce qu'une bibliothèque ?"
time: 8,
questionNum: 1,
totalQuestions : x
gamePin
picture
*/
let gamePin = (typeof data.gamePin == 'undefined')?'PIN':'Pin: ' + data.gamePin;

    const docTxtAnswer1=document.getElementById('txtAnswer1');
    const docTxtAnswer2=document.getElementById('txtAnswer2');
    const docTxtAnswer3=document.getElementById('txtAnswer3');
    const docTxtAnswer4=document.getElementById('txtAnswer4');

    const questionPicture=document.getElementById('questionPicture');
    questionPicture.style.display = 'none';

    const docAnswer1=document.getElementById('answer1');
    const docAnswer2=document.getElementById('answer2');
    const docAnswer3=document.getElementById('answer3');
    const docAnswer4=document.getElementById('answer4');

    const btnResults=document.getElementById('myBtnResults');
    btnResults.style.display = "none";

    const docCocheAnswer1=document.getElementById('cocheAnswer1');
    const docCocheAnswer2=document.getElementById('cocheAnswer2');
    const docCocheAnswer3=document.getElementById('cocheAnswer3');
    const docCocheAnswer4=document.getElementById('cocheAnswer4');

    docAnswer1.style.opacity = 1;
    docAnswer2.style.opacity = 1;
    docAnswer3.style.opacity = 1;
    docAnswer4.style.opacity = 1;

    docCocheAnswer1.style.display = "none";
    docCocheAnswer2.style.display = "none";
    docCocheAnswer3.style.display = "none";
    docCocheAnswer4.style.display = "none";

    document.getElementById('question').textContent = data.q1;
    docTxtAnswer1.textContent = data.a1;
    docTxtAnswer2.textContent = data.a2;
    docTxtAnswer3.textContent = data.a3;
    docTxtAnswer4.textContent = data.a4;
    let correctAnswer = data.correct;

    document.getElementById('gamePinTxt').textContent = gamePin;

    /*document.getElementById('gamePin').style.display = 'block';*/
    document.getElementById('num').innerHTML = ' ' + data.time;
    document.getElementById('questionNum').innerHTML = 'Question ' + data.questionNum + '/' + data.totalQuestions;

    document.getElementById('playersAnswered').innerHTML = "Réponses<br>" + data.playersAnswered + " / " + data.playersInGame;


    if(data.picture != '') {      
        console.log(data.picture);
        // remove all
        questionPicture.innerHTML = '';
        // ajout img src tag
        let imgTag=document.createElement("img");
        imgTag.src = data.picture;
        imgTag.classList.add("questionPicture")
        imgTag.classList.add("imgFlexBox");;
        questionPicture.appendChild(imgTag);
        questionPicture.style.display = 'block';
    }

	updateTimerNew(data.time);
});

socket.on('updatePlayersAnswered', function(data){
    socket.emit('serverLog','hostGame','updatePlayersAnswered');
	console.log("on hostGame::updatePlayersAnswered");
    console.log(data);
    document.getElementById('playersAnswered').innerHTML = "Réponses:<br>" + data.playersAnswered + " / " + data.playersInGame; 
});

// tout le monde a répondu, ou délai dépassé
// passer les paramètres playersAnswered et totalPlayers 

socket.on('questionOver', function(data){
    socket.emit('serverLog','hostGame','questionOver');
    let playerData = data.playerData;
    let correct = data.correct;
    const playersAnswered = data.playersAnswered;
    const totalPlayers = data.totalPlayers;

    // bouton results
    //const btnResults=document.getElementById('myBtnResults');
    
    console.log("HostGame.js::on questionOver");
    clearInterval(timer);
    const docSquare1=document.getElementById('square1');
    const docSquare2=document.getElementById('square2');
    const docSquare3=document.getElementById('square3');
    const docSquare4=document.getElementById('square4');

    const docAnswer1=document.getElementById('answer1');
    const docAnswer2=document.getElementById('answer2');
    const docAnswer3=document.getElementById('answer3');
    const docAnswer4=document.getElementById('answer4');

    const docCocheAnswer1=document.getElementById('cocheAnswer1');
    const docCocheAnswer2=document.getElementById('cocheAnswer2');
    const docCocheAnswer3=document.getElementById('cocheAnswer3');
    const docCocheAnswer4=document.getElementById('cocheAnswer4');

    const questionPicture=document.getElementById('questionPicture');
    
    let answer1 = 0;
    let answer2 = 0;
    let answer3 = 0;
    let answer4 = 0;
    let total = 0;
    //Hide elements on page
    /*document.getElementById('timerText').style.display = "none";*/
    document.getElementById('gameInfos').style.display = "none";
    
    
    questionPicture.innerHTML = '';
    questionPicture.style.display = 'block';
    
    //Shows user correct answer with effects on elements
    if(correct == 1){
        docAnswer2.style.opacity = "60%";
        docAnswer3.style.opacity = "60%";
        docAnswer4.style.opacity = "60%";
        //let current = docAnswer1.innerHTML; 

        //docAnswer1.innerHTML = '<span class="coche">&#10004</span>' + "&nbsp;" + current;
        docCocheAnswer1.style.display = "inline-block";
/*
			<div id="answer1" class="answers-host-common kh-green">
				<div class="iconAnswer">
					<img src="../../images/square.svg" width="20px">
				</div>
				<div class="txtAnswer">
					<h3 id="txtAnswer1">Answer</h3>
				</div>
				<div id="cocheAnswer1" class="cocheAnswer">
					<span class="coche" style="display: none;">✔</span>
				</div>
			</div>
*/

    }else if(correct == 2){
        docAnswer1.style.opacity = "60%";
        docAnswer3.style.opacity = "60%";
        docAnswer4.style.opacity = "60%";
        docCocheAnswer2.style.display = "inline-block";
    }else if(correct == 3){
        docAnswer1.style.opacity = "60%";
        docAnswer2.style.opacity = "60%";
        docAnswer4.style.opacity = "60%";
        docCocheAnswer3.style.display = "inline-block";
    }else if(correct == 4){
        docAnswer1.style.opacity = "60%";
        docAnswer2.style.opacity = "60%";
        docAnswer3.style.opacity = "60%";
        docCocheAnswer4.style.display = "inline-block";
    }
    
    for(let i = 0; i < playerData.length; i++){
        if(playerData[i].answer == 1){
            answer1 += 1;
        }else if(playerData[i].answer == 2){
            answer2 += 1;
        }else if(playerData[i].answer == 3){
            answer3 += 1;
        }else if(playerData[i].answer == 4){
            answer4 += 1;
        }
        total += 1;
    }
    
    //Gets values for graph
    let pAnswer1 = answer1 / total * 100;
    let pAnswer2 = answer2 / total * 100;
    let pAnswer3 = answer3 / total * 100;
    let pAnswer4 = answer4 / total * 100;


    // <div class = "square kh-green" id = "square1"><span class="kh-white">x</span></div>
    document.getElementById('gameSquares').style.display = "block";
    docSquare1.querySelector("span").innerHTML = answer1;
    docSquare1.style.display = "inline-block";
    docSquare2.querySelector("span").innerHTML = answer2;
    docSquare2.style.display = "inline-block";
    docSquare3.querySelector("span").innerHTML = answer3;
    docSquare3.style.display = "inline-block";
    docSquare4.querySelector("span").innerHTML = answer4;
    docSquare4.style.display = "inline-block";
    
    docSquare1.style.height = pAnswer1 + "px";
    docSquare2.style.height = pAnswer2 + "px";
    docSquare3.style.height = pAnswer3 + "px";
    docSquare4.style.height = pAnswer4 + "px";
	
    document.getElementById('nextQButton').style.display = "block";
    document.getElementById('myBtnResults').style.display = "block";

    // update playersAnswered
    // <h4 id = "playersAnswered">Joueurs ayant répondu: </h4>
    const docPlayersAnswered = document.getElementById('playersAnswered');
    docPlayersAnswered.innerHTML = "Réponses<br>" + playersAnswered + " / " + totalPlayers ;
    
});

function nextQuestion(){

    console.log("function::hostGame.js::nextQuestion()");
    

    document.getElementById('nextQButton').style.display = "none";

    document.getElementById('gameSquares').style.display = "none";
    /*document.getElementById('square1').style.display = "none";
    document.getElementById('square2').style.display = "none";
    document.getElementById('square3').style.display = "none";
    document.getElementById('square4').style.display = "none";*/
    
    document.getElementById('gameQuestions').style.filter = "none";

    const questionPicture=document.getElementById('questionPicture');
    questionPicture.style.display = 'none';
    
    //document.getElementById('playersAnswered').style.display = "block";

    /*document.getElementById('timerText').style.display = "block";
    document.getElementById('num').innerHTML = " ";*/
    document.getElementById('gameInfos').style.display = "block";

    socket.emit('nextQuestion'); //Tell server to start new question
}

function displayScores() {
    // on appelle (emit) le server et on recupère en retour
    // l'objet data dans hostModalScores
    console.log("function::hostGame.js::displayScores()");

    socket.emit('appGetScores');
}

function cancelGame() {
    console.log("function::hostGame.js::cancelGame()");
    socket.emit('cancelGame'); // on envoie cancelGame au serveur app.js
}

function updateTimerNew(delay){
    time = delay; // on met à jour la variable globale time (compte à rebour)
    questionTime = delay; // fixe par question)
    timer = setInterval(function(){
        time -= 1;
        //console.log('updateTime ', time);
        socket.emit('updateTime', time);
        document.getElementById('num').textContent = " " + time;
        animateTimer();
        if(time == 0){
            socket.emit('timeUp');
        }
    }, 1000);
}

function animateTimer() {
    document.querySelector(".num").className = "num";
    window.requestAnimationFrame(function (time) {
      idcpt = window.requestAnimationFrame(function (time) {
        document.querySelector(".num").className = "num txtanim";
      });
    });
  }

socket.on('cancelHostPlayerGame', function(){ // 
    console.log("on hostGame::cancelHostPlayerGame");
    window.location.href = '../../';//Redirect user to 'join game' page
});


socket.on('hostModalScores', function(data){ // playersInGame
    console.log("hostGame.js::on hostModalScores");

    console.log(data);
    // iterations sur data (playersInGame)


    let modal = document.getElementById('myModal');
    //let body = document.getElementsByTagName('body');
    let container = document.getElementById('myContainer');

    // on ecrit dans le div modalGameScores
    let modalGameScores = document.getElementById('modalGameScores');
    // supprimer les éléments fils
    modalGameScores.innerHTML = '';

    let num = 1;
    // on affiche seulement les 8 premiers
    let maxPlayers = (data.length > 8)?8:data.length;

    // <div class="progress-group">
    let newItemGroup=document.createElement("div");
    newItemGroup.classList.add("progress-group");

    let maxScore = 0;
    for(let i = 0; i < maxPlayers; i++){
        if (parseInt(data[i].score) > maxScore) {
            maxScore = parseInt(data[i].score);
        }
    }

	for(let i = 0; i < maxPlayers; i++){
        console.log(num + " | " + data[i].name + " | " + parseInt(data[i].score));

		let newItem=document.createElement("div");
        let newItemNum=document.createElement("div");
        newItemNum.classList.add("modalScoreNum");
        let newItemName=document.createElement("div");
        newItemName.classList.add("modalScoreName");

        let newItemBar=document.createElement("div");
        newItemBar.classList.add("progressbar");
        newItemBar.classList.add("progress-yellow");
        //newItemBar.classList.add("progress-green");

        //newItemBar.dataset.value = parseInt(data[i].score); // data-value pour progress-bar
        //newItemBar.dataset.value = parseInt( data[i].score / maxScore * 100); // data-value pour progress-bar

        //let floatValue = data[i].score / maxScore * 100 ;
        //let floatValue = data[i].score ;
        newItemBar.dataset.value = data[i].score.toFixed(0);
        newItemBar.dataset.max = maxScore.toFixed(0);

        //let newItemScore=document.createElement("div");
        //newItemScore.classList.add("modalScoreScore");

        newItemNum.innerText = num;
        newItemName.innerText = data[i].name;
        //newItemScore.innerText = parseInt(data[i].score);
        newItem.appendChild(newItemNum);
        newItem.appendChild(newItemName);
        newItem.appendChild(newItemBar);
        
        //newItem.appendChild(newItemScore);

        //modalGameScores.appendChild(newItem);

        newItemGroup.appendChild(newItem);

		//newItem.classList.add("winner");
		//let newH3Item=document.createElement("H3");
		//newH3Item.innerText = num + ". " + data[i].name + " (" + parseInt(data[i].score) + " points)"; 
		//newItem.appendChild(newH3Item);
		//gameScores.appendChild(newItem);
		num += 1;
	}
    modalGameScores.appendChild(newItemGroup);

    // il faut ajouter de viv class=clear:both

    modal.className = "Modal is-visuallyHidden";
    setTimeout(function() {
      container.className = "MainContainer is-blurred";
      modal.className = "Modal";
    }, 100);
    container.parentElement.className = "ModalOpen";

    // appel fonction de modal.js
    lanceAnimation();
});

socket.on('GameOver', function(data){ // playersInGame

	console.log("hostGame.js::GameOver");
    socket.emit('serverLog', 'hostGame', 'GameOver');

    /*document.getElementById('gamePin').style.display = "none"; // affichage code pin*/

    document.getElementById('nextQButton').style.display = "none"; // affichage bouton next
    document.getElementById('myBtnResults').style.display = "none"; // affichage bouton results
    document.getElementById('myBtnCancel').style.display = "none"; // affichage bouton annuler
    //document.getElementById('headButtons').style.display = "none";

    /*
    document.getElementById('square1').style.display = "none";
    document.getElementById('square2').style.display = "none";
    document.getElementById('square3').style.display = "none";
    document.getElementById('square4').style.display = "none";
    */
    document.getElementById('gameSquares').style.display = "none";
    
    document.getElementById('gameQuestions').style.display = "none";
    /*
    document.getElementById('question').style.display = "none";
    document.getElementById('answer1').style.display = "none";
    document.getElementById('answer2').style.display = "none";
    document.getElementById('answer3').style.display = "none";
    document.getElementById('answer4').style.display = "none";
    */

    document.getElementById('gameInfos').style.display = "none";
    document.getElementById('gameOver').style.display = "block";

    //document.getElementById('timerText').innerHTML = "";
    //document.getElementById('playersAnswered').innerHTML = "";

    document.getElementById('questionNum').style.display = "none";
 
	
	// new

	let gameScores = document.getElementById('gameScores');
	
	let num = 1;

	for(let i = 0; i < data.length; i++){
		let newItem=document.createElement("div");
		newItem.classList.add("winner");
		let newH3Item=document.createElement("H3");
        newH3Item.innerText = num + ". " + data[i].name + " (" + data[i].score + " points)";  
		newItem.appendChild(newH3Item);
		gameScores.appendChild(newItem);
		num += 1;
	}
    gameScores.style.display = "block";
	
    
	let homeLink = document.createElement("a");
    let hr = document.createElement("hr");
    let center = document.createElement("div");
    center.style.textAlign = "center";

	homeLink.innerText = "Accueil";
    homeLink.id = "home";
    homeLink.href = "/";
    homeLink.classList.add("link");

    // <div id="host2" style="text-align:center"><a href="/create/" id="host">Click here to host a Kraphoot!</a></div>

    center.appendChild(homeLink); // ok
    gameScores.appendChild(hr); // ok
    gameScores.appendChild(center); // ok

});


window.onload = function(event) {
    //console.log('keepFullScreen');
    //keepFullScreen();
};





















