const colors = ['#4CAF50', '#f94a1e', '#3399ff', '#ff9933'];


window.onload = function() {

    // call api to get users

    getUsers();



    

    document.getElementById("editUsersForm").onsubmit = function onSubmit(form) {
        let isValid = true;
        //alert('form submitted');
        form.preventDefault();

        //validate your elems here
        // radio
        let rd = document.querySelector('input[name=check]:checked');
        let rdValue = rd ? rd.value : "";
        console.log('rdValue:', rdValue);
        if (rdValue == '') isValid = false;

        // action
        let theAction = document.getElementById('type');
        let actionValue = theAction.value;
        console.log('actionValue:', actionValue);

        // activate

        if (!isValid) {
            alert("Please check your fields!");
            return false;
        }
        else {
            let result;
            switch(actionValue) {
                case 'password':
                    // code block
                    result = prompt("new password", '');
                    if (result) updateUserPassword(rdValue, result); // null = cancelled
                    break;
                case 'rename':
                    // code block
                    result = prompt("new username", rdValue);
                    if (result && result !== rdValue) updateUserName(rdValue, result);
                    break;
                case 'delete':
                    // code block
                    result = confirm("Are you sure you wand to remove username " + rdValue + " ?");
                    break;
                case 'activate':
                    // code block
                    let active = document.querySelector('input[name=check]:checked').dataset.active;
                    console.log('active:', active);
                    let newactive = Number(!parseInt(active));
                    console.log('new active:', newactive);
                    updateUserActive(rdValue, newactive);
                    break;
                default:
                  // code block
              }

            //you are good to go
            return true;
        }
    }
}

function questionColor(n){
    let indice = n % 4 ;
    return colors[indice];
}

// shows the error returned by the server ({changes: 0, err: '...'}) when an update did not happen
function notifyIfFailed(data) {
    if (data && data.err) alert(data.err);
}

async function getUsers() {
    console.log('In getUsers');

    const url = "/api/users";
        // an array of properties
        const prop = {
            method: "GET",
            headers: new Headers({'Content-Type': 'application/json; charset=UTF-8'})
        };
      
        const response = await fetch(url, prop) // response = promise 
            .then(response => {
                // Check if the request was successful
                // If the Promise returned is resolve, the function within the then() method is executed
                if (!response.ok) {
                  throw new Error(`Response status: ${response.status}`);
                }
                // Parse the response as JSON
                return response.json();
              })
              .then(data => {
                // The JSON data still needs to be processed. 
                // Add another then() statement with a function that has an argument called data
                // console.log('data (json):', data);
                
                // fill table from json
                usersTableId = document.getElementById('allUsers');
                let i=0;

                data.forEach((u) => {
                    try{
                        i++;
                        let row = document.createElement("tr");
                        row.setAttribute('id', 'r' + i );

                        let colCheck = document.createElement('td');
                        colCheck.classList.add('td2');
                        let radioButton = document.createElement('input');
                        radioButton.setAttribute('id', 'check_' + i );
                        radioButton.value = u.username;
                        radioButton.setAttribute('name', 'check' );
                        radioButton.setAttribute('type', 'radio' );
                        radioButton.dataset.id = u.username;
                        radioButton.dataset.row = i;
                        radioButton.dataset.active = u.active;
                        row.appendChild(colCheck);
                        colCheck.appendChild(radioButton);

                        let colUser = document.createElement('td');
                        colUser.setAttribute('id', 'r' + i + 'Username');
                        colUser.innerText = u.username;
                        row.appendChild(colUser);

                        let colActive = document.createElement('td');
                        colActive.setAttribute('id', 'r' + i + 'Active');
                        colActive.innerText = u.active;
                        row.appendChild(colActive);

                        usersTableId.appendChild(row);
                    } catch(err) {
                        console.log('error');
                    }
                });

              })
              .catch(error => {
                // Handle any errors that occurred during the fetch
                console.error('Fetch error:', error);
              });
  }


async function updateUserPassword(userName, password) {
    console.log('In updateUserPassword');

    // the password is sent as is (over HTTPS) and hashed by the server: never hash it in the browser,
    // the hash would then BE the password
    const url = "/api/updateUserPassword";

        const prop = {
          method: "POST",
          body: JSON.stringify({ username: userName, password: password }),
          headers: {"Content-Type": "application/json", "X-Requested-With": "fetch"}
      };
      
        const response = await fetch(url, prop) // response = promise 
            .then(response => {
                // Check if the request was successful
                // If the Promise returned is resolve, the function within the then() method is executed
                if (!response.ok) {
                  throw new Error(`Response status: ${response.status}`);
                }
                // Parse the response as JSON
                return response.json();
              })
              .then(data => {
                // { changes: 1, lastInsertRowid: 0 }
                console.log('password updated, changes:', data.changes);
                if (data.changes == 1) {
                    alert('Password changed');
                } else {
                    notifyIfFailed(data);
                }
              })
              .catch(error => {
                // Handle any errors that occurred during the fetch
                console.error('Fetch error:', error);
              });
  }

async function updateUserName(oldUserName, newUserName) {
    console.log('In updateUserName');

    const url = "/api/updateDbUserName";
        // an array of properties
        const prop = {
            method: "POST",
            body: JSON.stringify({ oldUserName: oldUserName, newUserName: newUserName }),
            headers: {"Content-Type": "application/json", "X-Requested-With": "fetch"}
        };
      
        const response = await fetch(url, prop) // response = promise 
            .then(response => {
                // Check if the request was successful
                // If the Promise returned is resolve, the function within the then() method is executed
                if (!response.ok) {
                  throw new Error(`Response status: ${response.status}`);
                }
                // Parse the response as JSON
                return response.json();
              })
              .then(data => {
                // The JSON data still needs to be processed. 
                // Add another then() statement with a function that has an argument called data
                console.log('data (json):', data);

                if (data.changes == 1) {
                    // recupere le numero de la ligne
                    let ligneDom = document.querySelector('input[name=check]:checked').dataset.row;
                    // recupere la cellule (r + Username)
                    let myCell=document.getElementById('r' + ligneDom + 'Username');
                    // mise à jour
                    myCell.textContent = newUserName.trim();
                } else {
                    notifyIfFailed(data);
                }
              })
              .catch(error => {
                // Handle any errors that occurred during the fetch
                console.error('Fetch error:', error);
              });
 
        /*
        fetch() retourne ensuite une promesse contenant la réponse (si tout se passe bien).
        On ne peut pas exploiter la réponse renvoyée dans cette promesse en l’état : il faut indiquer le format de réponse souhaité. 
        Ici, on choisit JSON avec response.json().
        */

        /*
        Finalement, on traite les erreurs avec le bloc catch et on affiche l’erreur rencontrée si on en rencontre effectivement une.
        */
  }

  async function updateUserActive(userName, active) {
    console.log('In updateUserActive');

    const url = "/api/updateUserActive";
        // an array of properties
        const prop = {
            method: "POST",
            body: JSON.stringify({userName: userName, active: active}),
            headers: new Headers({'Content-Type': 'application/json; charset=UTF-8', 'X-Requested-With': 'fetch'})
        };

        const response = await fetch(url, prop) // response = promise 
        .then(response => {
            // Check if the request was successful
            // If the Promise returned is resolve, the function within the then() method is executed
            if (!response.ok) {
              throw new Error(`Response status: ${response.status}`);
            }
            // Parse the response as JSON
            return response.json();
          })
          .then(data => {
            console.log('data (json):', data);
            if (data.changes != 1) {
                notifyIfFailed(data);
                return;
            }

            // dataset
            document.querySelector('input[name=check]:checked').dataset.active = active; // dataset
            // column
            // recupere le numero de la ligne
            let ligneDom = document.querySelector('input[name=check]:checked').dataset.row;
            // recupere la cellule
            let myCell=document.getElementById('r' + ligneDom + 'Active');
            // mise à jour
            myCell.textContent = active;


          })
          .catch(error => {
            // Handle any errors that occurred during the fetch
            console.error('Fetch error:', error);
          });
        }


