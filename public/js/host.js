var socket = io();

let params = queryStringToObject(window.location.search);
//console.log('paramètres:', params);


//let handshake = socket.handshake;
//console.log(socket.io);

//console.dir("engine id: " + socket.io.engine.id);
console.log("engine hostname: " + socket.io.engine.hostname);
console.log("engine port: " + socket.io.engine.port);
console.log("engine secure: " + socket.io.engine.secure);
console.log("quizz id: " + params.id);


//console.log("referer: " + socket.handshake.headers.referer);

let baseUrl = socket.io.uri
console.log("io uri: " + baseUrl); //ok, on va l'utiliser

//const qr = require('qrcode');

//When host (clients) connects to server
socket.on('connect', function() {
    console.log('host::on connect');
    document.getElementById('players').value = "";
    
    //Tell server that it is host connection
    socket.emit('host-join', params);
    // il manque username pour host-join
});

socket.on('showGamePin', function(data){
    console.log("host::on showGamePin");
   document.getElementById('gamePinText').textContent = data.pin;
   // new
   document.getElementById('edit').setAttribute('data-gameid', data.gameid);
   document.getElementById('edit').setAttribute('onclick', "editGame(" + Number(data.gameid) + ")")
});

socket.on('showQRCode', function(data){
    console.log('host::on showQRCode ');
    //console.log(data.qr);
    
    // ajout dans l'IMG 

    let q = document.getElementById('imgqrcode');
    q.src = data.qr;
    let d = document.getElementById('divqrcode');
    d.style.display="block";

 });

//Adds player's name to screen and updates player count
socket.on('updatePlayerLobby', function(data){ // data=playersInGame
    console.log('host::on updatePlayerLobby');
    socket.emit('serverLog', 'host', 'in updatePlayerLobby');


    document.getElementById('players').value = "";

    // new JFA
    let playerListDiv = document.getElementById('playerList');
    playerListDiv.innerHTML = "";
    playerListDiv.style.display = 'block';


    for(var i = 0; i < data.length; i++){
        let div = document.createElement("div");
        div.classList.add("playerBox");
        div.textContent = data[i].name;
        console.log('add player ' + data[i].name);
        playerListDiv.appendChild(div);
    }

    for(var i = 0; i < data.length; i++){
        document.getElementById('players').value += data[i].name + "\n";
    }

    console.log('nbPlayers='+data.length);

    document.getElementById('nbPlayers').innerText = data.length;
 
});

//Tell server to start game if button is clicked
function startGame(){
    console.log("host::startGame");
    socket.emit('startGame');
}

function endGame(){
    console.log("host::endGame");
    window.location.href = "/";
}

function editGame(id){
    console.log("host::editGame:gameId: " + id);
      
    window.location.href = "/create/quiz-editor/?id=" + id;
    // socket.emit('editGame'); // interro Server pour avoir l'Id du jeu à partir du socket (game.gameid)
    // ou alors, on va sur le href, et dans le on.connect de la page on lance editGame
}

socket.on('cancelGame', function(){
    console.log('host::cancelGame');
    window.location.href="/";
});


//When server starts the game
socket.on('gameStarted', function(id){
    console.log('host::on gameStarted!');
    window.location.href="/host/game/" + "?id=" + id;
});

socket.on('editGameStarted', function(id){
    console.log('host::on editGameStarted');
    window.location.href="/create/quiz-editor/" + "?id=" + id;
});

socket.on('noGameFound', function(){
console.log('host::on noGameFound');
   window.location.href = '../../';//Redirect user to 'join game' page
});


