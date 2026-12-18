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


function startAnimation(element, duration, onprogress, oncomplete) {
    let startTime;
  
    function repeatAnimation(timestamp) {
      if (undefined === startTime) {
        startTime = timestamp;
      }
      const progress = (timestamp - startTime);
      const pourcent = progress / duration * 100;
  
      if (progress < duration) {
        onprogress && onprogress(element, pourcent);
        element.requestID = window.requestAnimationFrame(repeatAnimation);
      }
      else {
        oncomplete && oncomplete(element, 100);
      }
    }
    window.cancelAnimationFrame(element.requestID);
    element.requestID = window.requestAnimationFrame(repeatAnimation);
  }

  function onprogress(element, pourcent) {
    let floatValue = element.dataset.value / element.dataset.max * 100 ;
    //const max = element.dataset.value || 100;
    const max = floatValue || 100;
    const inc = max / 100;
    const value = inc * pourcent;
    //element.textContent = value.toFixed(0) + "%";
    element.style.backgroundSize = value + "%";
  }
  
  function oncomplete(element, pourcent) {
    onprogress(element, 100);
    element.textContent = element.dataset.value + ' pts';
  }

  function lanceAnimation() {
    const duration = 2000;
    const elements = document.querySelectorAll(".progressbar");
    elements.forEach((el) => {
      startAnimation(el, duration, onprogress, oncomplete);
    });
  }