// Get the modal
var modal = document.getElementById('myModal');
let modalPassword = document.getElementById('myModalPassword');

// Get the main container and the body
let body = document.getElementsByTagName('body');
let container = document.getElementById('myContainer');

// Get the open button
let btnOpenResults = document.getElementById("myBtnResults");

// Get the close button
let iconCloseResults = document.getElementById("iconCloseResults");
let btnCloseResults = document.getElementById("btnCloseResults");


// Close the modal results (icon)
iconCloseResults.onclick = function() {
    console.log('modal.js::click iconCloseResults');
    modal.className = "Modal is-hidden is-visuallyHidden";
    body.className = "";
    container.className = "MainContainer";
    container.parentElement.className = "";
} 

// Close the modal results (button)
btnCloseResults.onclick = function() {
    console.log('modal.js::click btnCloseResults');
    modal.className = "Modal is-hidden is-visuallyHidden";
    body.className = "";
    container.className = "MainContainer";
    container.parentElement.className = "";
}

/*
formPassword.onclick = function() {
  console.log('modal.js::click form password');
}
*/

// When the user clicks anywhere outside of the modal, close it
window.onclick = function(event) {
    if (event.target == modal) {
        modal.className = "Modal is-hidden";
        body.className = "";
        container.className = "MainContainer";
        container.parentElement.className = "";
    }
}