var socket = io();

socket.on('connect', function(){

    // on recupere l'auteur du quizz genéré par le template pug
    let author = document.getElementById('author').textContent;
    //socket.emit('serverLog','author',author);
    //console.log('author:', author);

    socket.emit('requestDbNames', author, function(data) {
        console.log('create::requestDbNames callback');
        //gameNamesData
        let div = document.getElementById('game-list');
        div.innerHTML=''; // pour vider 
    
        for(var i = 0; i < Object.keys(data).length; i++){
            
            //console.log(data[i]);
    
            let gameDiv = document.createElement('div');
            gameDiv.classList.add('gameDiv');
    
            // button
            var button = document.createElement('button');
            button.textContent = data[i].name; // quizz_name
            button.setAttribute('onClick', "startGame('" + Number(data[i].id) + "')"); // quizz_id
    
            button.setAttribute('data-quizzid', data[i].id); // quizz_id
            button.setAttribute('title', data[i].id); // quizz_id
    
            button.classList.add('gameButton');
            button.setAttribute('id', 'gameButton'+i);
            
            // description
            let desc = document.createElement('div');
            desc.classList.add('gameDescription');
            desc.textContent = data[i].description;
    
            gameDiv.appendChild(button);
            gameDiv.appendChild(desc);
            div.appendChild(gameDiv);
        }
    });
});


    socket.on('username',function(data) {
        console.log('on username:',data )
    });



function startGame(data){
    window.location.href="/host/" + "?id=" + data;
}
