let socket = io();
let playerAnswered = false;
let correct = false;
let points = 0;
let name;
let score = 0;
let timer = 0;

let params = queryStringToObject(window.location.search);

socket.on('connect', function() {
	console.log("on::playerGame.js::connect");
    //Tell server that it is host connection from game view
    socket.emit('player-join-game', params);

    //console.log(socket);
    
    document.getElementById('answer1').style.visibility = "visible";
    document.getElementById('answer2').style.visibility = "visible";
    document.getElementById('answer3').style.visibility = "visible";
    document.getElementById('answer4').style.visibility = "visible";
});

socket.on('noGameFound', function(){
    console.log('on::playerGame.js::noGameFound');
    window.location.href = '../../';//Redirect user to 'join game' page
});

socket.on('cancelGame', function(){
    console.log('on::playerGame.js::cancelGame');
    window.location.href="/";
});

function answerSubmitted(num){
	console.log("fn::playerGame::answerSubmitted " + num + ' timer=' + timer);
    socket.emit('serverLog', 'playerGame', 'answerSubmitted, timer='+timer);
    if(playerAnswered == false){
        playerAnswered = true;
		
        socket.emit('playerAnswer', num); //Sends player answer to server (the server measures the time itself)
        socket.emit('serverLog', 'playerGame', 'answerSubmitted, display block');

        console.log("fn::playerGame::answerSubmitted display Attente des autres joueurs");

        document.getElementById('message').style.backgroundColor = "rgb(216, 158, 0)";
        document.getElementById('msgHeader').innerHTML = "Réponse transmise !";
        document.getElementById('msgNote').innerHTML = "Attente des autres joueurs...";
        document.getElementById('message').style.display = "block";
        
        //Hiding buttons from user
        socket.emit('serverLog', 'playerGame', 'answerSubmitted, hide buttons');
        console.log("fn::playerGame::answerSubmitted display hide answer buttons");
        document.getElementById('answer1').style.visibility = "hidden";
        document.getElementById('answer2').style.visibility = "hidden";
        document.getElementById('answer3').style.visibility = "hidden";
        document.getElementById('answer4').style.visibility = "hidden";

        //cacher headerGame
        document.getElementById('headerGame').style.display = "block";
    }
}

// Get results on last question
// only if there is an answer
socket.on('answerResult', function(data){
    socket.emit('serverLog', 'playerGame', 'answerResult, statut='+data.statut+', points='+data.points);
    if(data.statut == true){
        correct = true;
        points = data.points;
    } else {
        correct = false;
        points = 0;
    }
    playerAnswered = true;
});

socket.on('updateTimerClient', function(t){ 
    //console.log('on playerGame::updateTimerClient ' + t);
    //socket.emit('serverLog', 'playerGame', 'updateTimerClient ' + t);
    timer = t;
});  

socket.on('questionOver', function(data){
	console.log("on playerGame::questionOver");
    console.log("statut: " + data.statut); // "timeUp"
    socket.emit('serverLog', 'playerGame', 'questionOver ' + data.statut);
    //socket.emit('serverLog', 'playerGame', data.statut + ' ' + data.points);

    if(correct == true){
        console.log("on questionOver bonne reponse display message");
        document.getElementById('message').style.backgroundColor = "#40c800";
        document.getElementById('msgHeader').innerHTML = "Bonne réponse";
        //document.getElementById('msgNote').innerHTML = "+" + lastPoints; // dans updateLastPoints
        document.getElementById('msgNote').innerHTML = "+" + points;
        document.getElementById('message').style.display = "block";
    }else{
        console.log("on questionOver mauvaise reponse display message");
        document.getElementById('message').style.backgroundColor = "#ff0000";
        document.getElementById('msgHeader').innerHTML = "Mauvaise réponse...";
        document.getElementById('msgNote').innerHTML = "On croit en toi !";
        document.getElementById('message').style.display = "block";
    }

    if (playerAnswered == false && data.statut=="timeUp"){
        console.log("on questionOver temps écoulé display message");
        document.getElementById('message').style.backgroundColor = "rgb(216, 158, 0)";
        document.getElementById('msgHeader').innerHTML = "Le temps est écoulé";
        document.getElementById('msgNote').innerHTML = "La roue peut encore tourner !";
        document.getElementById('message').style.display = "block";
    }

    document.getElementById('answer1').style.visibility = "hidden";
    document.getElementById('answer2').style.visibility = "hidden";
    document.getElementById('answer3').style.visibility = "hidden";
    document.getElementById('answer4').style.visibility = "hidden";
    let gameAnswers = document.getElementById('gameAnswers');
    gameAnswers.style.display = 'none';
    document.getElementById('homeLink').style.display="none";
    document.getElementById('headerGame').style.display="block";
    //socket.emit('getScore');
});

socket.on('nextQuestionPlayer', function(data){
    
	console.log("on::playerGame.js::on nextQuestionPlayer");
    console.log(data);
    socket.emit('serverLog', 'playerGame', 'nextQuestionPlayer');

    correct = false;
    points = 0;
    playerAnswered = false;
    allAnswered = false;

    document.getElementById('questionNum').innerHTML = 'Question: ' + data.currentQuestion + '/' + data.nbQuestions;
    
    document.getElementById('answer1').style.visibility = "visible";
    document.getElementById('answer2').style.visibility = "visible";
    document.getElementById('answer3').style.visibility = "visible";
    document.getElementById('answer4').style.visibility = "visible";

    console.log("on nextQuestionPlayer hide message");
    document.getElementById('message').style.display = "none";
    document.body.style.backgroundColor = "white";

    let gameAnswers = document.getElementById('gameAnswers');
    console.log("on nextQuestionPlayer display answers");
    gameAnswers.style.display = 'block';
    document.getElementById('headerGame').style.display="none";
});


socket.on('gamePlayerQuestion', function(data){
    console.log('gamePlayerQuestion');
    console.log(data);
});


socket.on('cancelHostPlayerGame', function(){ // 
    console.log("on playerGame::cancelHostPlayerGame");
    window.location.href="/";
});

socket.on('hostDisconnect', function(){
    console.log("on::playerGame.js::hostDisconnect");
    window.location.href = "../../";
});

socket.on('playerGameData', function(playerData, game){
	console.log("on::playerGame.js::playerGameData");
    //console.log(playerData);
    //console.log(game);
    console.log('Question ' + game.question  + '/' + game.nbQuestions);
	
	for(let i = 0; i < playerData.length; i++){
	   if(playerData[i].playerId == socket.id){
		   document.getElementById('nameText').textContent = playerData[i].name;
           document.getElementById('pinText').textContent = "Pin: " + playerData[i].pin;
           document.getElementById('questionNum').innerHTML = "Question: " + game.question + '/' + game.nbQuestions;
           
	   }
	}
});

socket.on('GameOver', function(data){

    //console.log(data);
    socket.emit('serverLog', 'playerGame', 'GameOver');

	console.log("on::playerGame.js::GameOver start");
    let gameAnswers = document.getElementById('gameAnswers');
    gameAnswers.style.display = 'none';
    document.getElementById('answer1').style.visibility = "hidden";
    document.getElementById('answer2').style.visibility = "hidden";
    document.getElementById('answer3').style.visibility = "hidden";
    document.getElementById('answer4').style.visibility = "hidden";
    document.getElementById('message').style.display = "block";
    document.getElementById('message').style.backgroundColor = "#40c800";
    document.getElementById('msgHeader').innerHTML = "GAME OVER";
    document.getElementById('msgNote').innerHTML = "";
    document.getElementById('questionNum').innerHTML = "";
    document.getElementById('headerGame').style.display="block";
    
    // mettre le lien accueil

    let homeLink = document.createElement("a");
    let hr = document.createElement("hr");

    let divaccueil = document.createElement("div");
    divaccueil.style.textAlign = "center";
    divaccueil.style.position = "absolute";
    divaccueil.style.right = "10px";
    divaccueil.style.top = "20px";

	homeLink.innerText = "Accueil";
    homeLink.href = "/";
    homeLink.id = "home";
    homeLink.classList.add("link");

    document.getElementById('homeLink').appendChild(homeLink);
    document.getElementById('homeLink').style.display="block";

    console.log("on::playerGame.js::GameOver end");
    
});

function displayWaiting() {
    socket.emit('serverLog', 'playerGame', 'displayWaiting');
}

window.onload = function(event) {};


