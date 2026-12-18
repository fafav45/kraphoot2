var socket = io();  

// Get the modal
let modalPassword = document.getElementById('myModalPassword');

// Get the main container and the body
let body = document.getElementsByTagName('body');
let container = document.getElementById('myContainer');

//get the pin field
let pinBox = document.getElementById('pin');
let nameBox = document.getElementById('name');
let btnJoinButton = document.getElementById('joinButton');

btnJoinButton.onclick = function(evt) {
    console.log('joinButton onclick');
    if (nameBox.value == "" || pinBox.value == "") {
        console.log('pin or name null');
        evt.preventDefault();
    } else {
        return true;
    }
}


socket.on('updatePin', function(data, fn) {
	console.log('modalPassword::updatePin');
    if(data) {
        console.log('modalPassword.js::on updatePin ' + data);
        let pseudoPin = document.getElementById('pin');
        pseudoPin.value = data;
		fn('updatePin terminated');
    }
});


function readCookie(name) {
	var nameEQ = name + "=";
	var ca = document.cookie.split(';');
	for(var i=0;i < ca.length;i++) {
		var c = ca[i];
		while (c.charAt(0)==' ') c = c.substring(1,c.length);
		if (c.indexOf(nameEQ) == 0) return c.substring(nameEQ.length,c.length);
	}
	return null;
}

