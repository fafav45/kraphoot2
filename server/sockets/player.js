const dbo = require('../kptdb');
const {games, players} = require('../state');
const {isNonEmptyString, cleanForLog} = require('../validation');
const {ANSWER_GRACE_SECONDS, scoreCalculation} = require('../gameLogic');

// Player side of a game: join, answer, score (players are anonymous)
module.exports = function registerPlayerHandlers({io, socket, on}) {

    //When player connects for the first time

    on('player-join', (params) => {
        
        if (!params || !isNonEmptyString(params.name, 50)) {
            console.log('player-join ignored: invalid name');
            return socket.emit('lobbyNoGameFound');
        }
        console.log("on player-join " + cleanForLog(params.name)); // playerGame & lobby
        let gameFound = false; //If a game is found with pin provided by player
        let gameAlreadyStarted = false; //If a game is found with pin provided by player
        
        
        //For each game in the Games class
        for(let i = 0; i < games.games.length; i++){
            //If the pin is equal to one of the game's pin
            if(params.pin == games.games[i].pin){

                // seulement si le jeu n'est pas demarré ! gameLive

                console.log('connection:gameLive: ' + games.games[i].gameLive);

                let hostId = games.games[i].hostId; //Get the id of host of game
                socket.join(params.pin); //Player is joining room based on pin

                if(games.games[i].gameLive == true) {
                    gameAlreadyStarted = true;
                } else { 
                
                    console.log('connection:Player connected to game (' + params.name + ')');
                    players.addPlayer(hostId, socket.id, params.name, 0, params.pin, 0, {}); //add player to game
                    
                    let playersInGame = players.getPlayers(hostId); //Getting all players in game
                    
                    console.log('player-join::(host)updatePlayerLobby::Sending host player data to display, pin '+params.pin);
                    io.to(params.pin).emit('updatePlayerLobby', playersInGame); //Sending host data to display. host only
                    // socket.emit non utilisé car on envoie au host
                }
                gameFound = true; //Game has been found
            }
        }
        
        //If the game has not been found
        if(gameFound == false){
            socket.emit('lobbyNoGameFound'); //Player is sent back to 'join' page because game was not found with pin. player
        }

        // if the game is already started...
        if(gameAlreadyStarted == true) {
            console.log('connection:game already started ! ' + params.pin);
            socket.emit('gameAlreadyStarted'); // player
        }
    });
    
    //When the player connects from game view
    on('player-join-game', (data) => {
        console.log("on player-join-game");
        //console.log(data);
        let player = players.getPlayer(data && data.id);
        let game = player && games.getGame(player.hostId);
        if(player && game){
            socket.join(game.pin);
            player.playerId = socket.id;//Update player id with socket id
            
            let playerData = players.getPlayers(game.hostId);

            //console.log(playerData);

			/*
				You can send any number of arguments, and all serializable data structures are supported,
				including binary objects like Buffer or TypedArray.
			*/
            socket.emit('playerGameData', playerData, game); // playerGame
        }else{
            socket.emit('noGameFound');//No player found
        } 
    });

    //Sets data in player class to answer from player

    // The answer time is measured by the server (game.questionStart). The values sent by the
    // client (answer number, timer) are never trusted.
    on('playerAnswer', function(num){

        console.log('on playerAnswer, num=' + cleanForLog(num));
        const answer = parseInt(num, 10);
        if (![1, 2, 3, 4].includes(answer)) return;
        let player = players.getPlayer(socket.id);
        if (!player) return; // not a player (e.g. a host or an unknown client)
        if (player.answer) return; // one answer per question (nextQuestion resets it to 0)
        let hostId = player.hostId;
        let playerNum = players.getPlayers(hostId);
        let game = games.getGame(hostId);
        if (!game) return;
        if (game.questionLive != true) return; // the question is over

        dbo.dbQueryActiveQuestions(game.gameId, function(result) {

            let results = JSON.parse(JSON.stringify(result));
            let question = results[game.question - 1];
            if (!question) return;

            let correctAnswer = question.correct;
            let totalTime = question.time;
            let points = question.points;
            let morePoints = question.morepoints;

            // seconds since the question was sent (NaN if it never was: refused)
            const elapsed = (Date.now() - game.questionStart) / 1000;
            if (!(elapsed <= totalTime + ANSWER_GRACE_SECONDS)) {
                console.log('playerAnswer refused: too late (' + elapsed + ' s for ' + totalTime + ' s)');
                return;
            }

            player.answer = answer;
            game.playersAnswered += 1;

            //Checks player answer with correct answer
            if(answer == correctAnswer){
                // calcul points + bonus
                let bonus = 0;
                console.log('answer ok, before scoreCalculation, elapsed=' + elapsed);
                if (morePoints == 1) bonus = scoreCalculation(socket.id, points, totalTime, totalTime - elapsed);
                points += bonus;
                console.log('points=', points);
                player.score += points;
                console.log('newscore=' + player.score);

                console.log('call answerResult with points=', points);
                socket.emit('answerResult', {statut: true, points: points});
            } else {
                console.log('call answerResult with points=',0);
                socket.emit('answerResult', {statut: false, points: 0});
            }

            //update host screen of num players answered (hostGame)
            console.log('call updatePlayersAnswered', playerNum.length, game.playersAnswered);
            io.to(game.pin).emit('updatePlayersAnswered', {
                playersInGame: playerNum.length,
                playersAnswered: game.playersAnswered
            });

            //Checks if all players answered
            if(game.playersAnswered == playerNum.length){
                game.questionLive = false; //Question has been ended bc players all answered under time
                let playerData = players.getPlayers(game.hostId);
                //Tell everyone that question is over (playerGame & hostGame)
                io.to(game.pin).emit('questionOver', {"statut": "allAnswered", playerData: playerData, "correct": correctAnswer, "playersAnswered": game.playersAnswered, "totalPlayers": playerNum.length}); //Tell everyone that question is over
            }
        });
    });

    on('getScore', function(){
        let player = players.getPlayer(socket.id);
        if (!player) return;
        socket.emit('newScore', player.score); // call from hostGame & resent to hostGame
    });
};
