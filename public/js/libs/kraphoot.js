/**
 * kraphoot common functions
 *
*/

// queryString to javascript object
const queryStringToObject = url =>
  [...new URLSearchParams(url.split('?')[1])].reduce(
    (a, [k, v]) => ((a[k] = v), a),
    {}
);


function toggleFullScreen() {
  // navigating to another page, changing tabs, or switching to another application (using, for example, Alt-Tab) while in fullscreen mode exits fullscreen mode as well.
  if (document.fullscreenEnabled) {
    // looking to see if document.fullscreenElement has a value
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen();
        document.getElementById("fullScreenIcon").src="/images/fullscreen-exit-alt.svg";
    } else if (document.exitFullscreen) {
        document.exitFullscreen();
        document.getElementById("fullScreenIcon").src="/images/fullscreen-alt.svg";
    }
  }
}
/*
function keepFullScreen() {
  
  if (!document.fullscreenElement) {
      console.log('!document.fullscreenElement');
      document.getElementById("fullScreenIcon").src="/images/fullscreen-exit-alt.svg";
  } else if (document.exitFullscreen) {
    console.log('document.exitFullscreen');
      document.getElementById("fullScreenIcon").src="/images/fullscreen-alt.svg";
  } 
}
  */
