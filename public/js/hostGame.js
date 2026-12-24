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
    
    // Shows user correct answers with effects on elements
    // "correct" holds the digits of the correct answers: 2 = answer 2, 13 = answers 1 and 3
    const correctDigits = String(correct).replace(/[^1-4]/g, ''); // "1,3" (CSV import) -> "13"
    const docAnswers = [docAnswer1, docAnswer2, docAnswer3, docAnswer4];
    const docCoches = [docCocheAnswer1, docCocheAnswer2, docCocheAnswer3, docCocheAnswer4];
    if(/^[1-4]+$/.test(correctDigits)){
        for(let n = 1; n <= 4; n++){
            if(correctDigits.includes(String(n))){
                docCoches[n - 1].style.display = "inline-block";
            }else{
                docAnswers[n - 1].style.opacity = "60%";
            }
        }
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
    // chaque barre affiche le symbole de sa réponse (triangle, losange, rond, carré) puis le nombre de réponses
    document.getElementById('gameSquares').style.display = "block";
    const symbols = ["\u25B2", "\u25C6", "\u25CF", "\u25A0"];
    const counts = [answer1, answer2, answer3, answer4];
    [docSquare1, docSquare2, docSquare3, docSquare4].forEach((docSquare, i) => {
        docSquare.querySelector("span").textContent = symbols[i] + " " + counts[i];
        docSquare.style.display = "inline-block";
    });
    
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


// place actuelle d'un joueur (ex aequo partagés : 1, 2, 2, 3), position dans la liste si pas encore classé
function playerRank(player, index){
    return (player.rank !== null && player.rank !== undefined) ? player.rank : index + 1;
}

// places gagnées depuis le classement précédent (négatif = places perdues), null si pas encore connu
function rankChange(player){
    if(player.rank === null || player.rank === undefined || player.previousRank === null || player.previousRank === undefined){
        return null;
    }
    return player.previousRank - player.rank;
}

// mouvement en texte : " ▲2" (gagne 2 places), " ▼1" (perd 1 place), "" sinon
function rankMovement(player){
    const gain = rankChange(player);
    if(gain > 0) return " \u25B2" + gain;
    if(gain < 0) return " \u25BC" + (-gain);
    return "";
}

// Tableau des scores en cours de partie (modale) : rang, pseudo, score et progression
socket.on('hostModalScores', function(data){ // playersInGame
    console.log("hostGame.js::on hostModalScores");

    let modal = document.getElementById('myModal');
    let container = document.getElementById('myContainer');

    let modalGameScores = document.getElementById('modalGameScores');
    modalGameScores.innerHTML = ''; // supprimer les éléments fils

    // on affiche seulement les 8 premiers
    let maxPlayers = (data.length > 8)?8:data.length;

    for(let i = 0; i < maxPlayers; i++){
        const player = data[i];
        const rank = playerRank(player, i);
        const gain = rankChange(player);

        const row = document.createElement("div");
        row.classList.add("scoreRow");
        if(rank === 1) row.classList.add("scoreRow-first");

        const rankCell = document.createElement("div");
        rankCell.classList.add("scoreRank");
        rankCell.textContent = rank;

        const nameCell = document.createElement("div");
        nameCell.classList.add("scoreName");
        nameCell.textContent = player.name;

        const pointsCell = document.createElement("div");
        pointsCell.classList.add("scorePoints");
        pointsCell.textContent = Math.trunc(Number(player.score));

        // progression : places gagnées (vert) ou perdues (rouge), rien si inchangé ou pas encore classé
        const changeCell = document.createElement("div");
        changeCell.classList.add("scoreChange");
        if(gain !== null && gain !== 0){
            const badge = document.createElement("span");
            badge.classList.add(gain > 0 ? "scoreUp" : "scoreDown");
            badge.textContent = (gain > 0 ? "\u25B2" : "\u25BC") + Math.abs(gain);
            changeCell.appendChild(badge);
        }

        row.appendChild(rankCell);
        row.appendChild(nameCell);
        row.appendChild(pointsCell);
        row.appendChild(changeCell);
        modalGameScores.appendChild(row);
    }

    modal.className = "Modal is-visuallyHidden";
    setTimeout(function() {
      container.className = "MainContainer is-blurred";
      modal.className = "Modal";
    }, 100);
    container.parentElement.className = "ModalOpen";
});

// Podium des 3 premiers : le 1er au centre, le 2e à gauche, le 3e à droite.
// Les 3 marches sont toujours affichées, même s'il y a moins de 3 joueurs : une marche sans joueur
// n'a ni pseudo ni score. Médaille et hauteur de marche suivent la place (rank) : des ex aequo
// partagent la même médaille.
function buildPodium(data){
    const podium = document.createElement("div");
    podium.classList.add("podium");

    const medals = {1: "gold", 2: "silver", 3: "bronze"};
    // un emplacement par position (0, 1, 2) : le joueur s'il existe, sinon la place de la position
    const top = [0, 1, 2].map((i) => {
        const player = data[i]; // undefined s'il y a moins de 3 joueurs
        return {player: player, place: player ? Math.min(playerRank(player, i), 3) : i + 1};
    });
    // ordre d'affichage : 2e, 1er, 3e
    const display = [top[1], top[0], top[2]];

    // chaque marche contient la médaille, puis le pseudo et le score si un joueur y est
    display.forEach((item) => {
        const step = document.createElement("div");
        step.classList.add("podiumStep", "podiumStep" + item.place);

        const medal = document.createElement("div");
        medal.classList.add("podiumMedal", "medal-" + medals[item.place]);
        medal.textContent = item.place;
        step.appendChild(medal);

        if(item.player){
            const name = document.createElement("div");
            name.classList.add("podiumName");
            name.textContent = item.player.name;

            const score = document.createElement("div");
            score.classList.add("podiumScore");
            score.textContent = Math.trunc(Number(item.player.score));

            step.appendChild(name);
            step.appendChild(score);
        }
        podium.appendChild(step);
    });
    return podium;
}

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

	   // podium des 3 premiers, puis la liste des suivants
	   gameScores.appendChild(buildPodium(data));

	for(let i = 3; i < data.length; i++){
		let newItem=document.createElement("div");
		newItem.classList.add("winner");
		let newH3Item=document.createElement("H3");
	       newH3Item.innerText = playerRank(data[i], i) + ". " + data[i].name + " (" + data[i].score + " points)" + rankMovement(data[i]);
		newItem.appendChild(newH3Item);
		gameScores.appendChild(newItem);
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





















