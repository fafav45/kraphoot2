var socket = io();

//When player connects to server
// The socket.on('connect') is an event fired upon a successful connection from the web browser
socket.on('connect', function() {
    console.log("lobby.js::connect");
    //var params = jQuery.deparam(window.location.search); //Gets data from url
    let params = queryStringToObject(window.location.search);

    //console.log(params);
    //creation cookie avec params.name
    createCookie("name",params.name,1);
    
    //Tell server that it is player connection
    socket.emit('serverLog', 'lobby', 'emit player-join');
    socket.emit('player-join', params);

});

//Boot player back to join screen if game pin has no match
socket.on('noGameFound', function(){
    window.location.href = '../';
});
//If the host disconnects, then the player is booted to main screen
socket.on('hostDisconnect', function(){
    window.location.href = '../';
});

//When the host clicks start game, the player screen changes
socket.on('gameStartedPlayer', function(){
    window.location.href="/player/game/" + "?id=" + socket.id;
});


socket.on('gameAlreadyStarted', function() {
    console.log('on lobby.js::gameAlreadyStarted');
    let divWaiting = document.getElementById('playerWaitingForHost');
    let divError = document.getElementById('playerError');
    let divGoHome = document.getElementById('playerGoHome');
    let txtMsg = document.getElementById('errorMsg');
    // rendre invisible divWaiting
    divWaiting.style.display = 'none';
    // rendre visible divError et divGoHome
    txtMsg.innerText = 'Le jeu a déjà démarré !';
    divError.style.display = 'block';
    divGoHome.style.display = 'block';
});

socket.on('lobbyNoGameFound', function() {
    console.log('on lobby.js::lobbyNoGameFound');
    let divWaiting = document.getElementById('playerWaitingForHost');
    let divError = document.getElementById('playerError');
    let divGoHome = document.getElementById('playerGoHome');
    let txtMsg = document.getElementById('errorMsg');
    // rendre invisible divWaiting
    divWaiting.style.display = 'none';
    // rendre visible divError et divGoHome
    txtMsg.innerText = 'Ce jeu n\'a pas été trouvé !';
    divError.style.display = 'block';
    divGoHome.style.display = 'block';
});



function createCookie(name,value,days) {
	if (days) {
		var date = new Date();
		date.setTime(date.getTime()+(days*24*60*60*1000));
		var expires = "; expires="+date.toGMTString();
	}
	else var expires = "";
	document.cookie = name+"="+value+expires+"; path=/";
}

function eraseCookie(name) {
	createCookie(name,"",-1);
} 


