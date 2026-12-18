const QRCode = require('qrcode');
const dbo = require('../kptdb');
const auth = require('../auth');
const {publicPath} = require('../paths');
const {games, players} = require('../state');
const {cleanForLog} = require('../validation');
const {getManagedQuiz} = require('../quizAccess');
const {newGamePin, checkFileExistsSync} = require('../gameLogic');

// Host side of a game: create the game, start it, questions, timer, scores, cancel
module.exports = function registerHostHandlers({io, socket, on, handshake}) {

    // When host connects for the first time (presenter)
    on('host-join', (data) =>{
        
        console.log("on host-join quizz=" + (data && cleanForLog(data.id)));

        // only a logged-in user may host, and only his own quizzes (admin: any quiz)
        const quiz = getManagedQuiz(socket.kptUser, data && data.id);
        if (!quiz) {
            console.log('host-join refused (user: ' + socket.kptUser + ')');
            return socket.emit('noGameFound');
        }
        const userNameGame = quiz.username;
        console.log('userNameGame: ', userNameGame);
  
        // Check to see if id passed in url corresponds to id of kahoot game in database
        dbo.dbQueryActiveQuestions(quiz.id, function(result) {

            if(result[0] !== undefined){
                //new pin for game
                let gamePin = newGamePin();
                if (gamePin === null) return socket.emit('noGameFound');
                //Creates a game with pin and host id. questionLive=false
                games.addGame(gamePin, socket.id, false, quiz.id, result.length, 0, 1, false, userNameGame, {});
                //Gets the game data
                let game = games.getGame(socket.id); 
                //The host is joining a room based on the pin
                socket.join(game.pin); // on associe le client (host) à la room game.pin
                console.log('Game Created with pin:', game.pin); 
                //Sending game pin to host so they can display it for players to join
                socket.emit('showGamePin', { // host.js
                    pin: game.pin,
                    gameid: quiz.id
                });

                // on construit l'image qr ici, et on l'envoie via showQRCode via un base64

                const proto = (handshake.headers['x-forwarded-proto'] || (handshake.secure ? 'https' : 'http')).split(',')[0].trim();
                const host = handshake.headers['x-forwarded-host'] || handshake.headers.host;
                const  myUrl = proto + '://' + host + '/?pin=' + game.pin
                //console.log(myUrl);

                // Converting the data into base64 
                QRCode.toDataURL(myUrl, function (err, code) {
                    if(err) return console.log('on host-join::qrcode::error occurred')
                    // Printing the code
                    //console.log(code);
                    socket.emit('showQRCode', {qr: code}); // host.js
                })

                
            } else {
                socket.emit('noGameFound');
            }
        });
    });
    
    //When the host connects from the game view. bouton commencer ?
	
    on('host-join-game', (data) => { // hostgame.js
        console.log("on host-join-game");
        let oldHostId = data && data.id;
        let game = games.getGame(oldHostId);//Gets game with old host id
        // only the logged-in author of the game (or admin) may take over the host role
        if(game && socket.kptUser && (socket.kptUser === game.username || socket.kptUser === auth.ADMIN_USER)){
            game.hostId = socket.id;//Changes the game host id to new host id
            let gamePin= (typeof game.pin == 'undefined')?'xxxxx':game.pin;
            socket.join(gamePin);
            let playerData = players.getPlayers(oldHostId);//Gets player in game
            for(let i = 0; i < Object.keys(players.players).length; i++){
                if(players.players[i].hostId == oldHostId){
                    players.players[i].hostId = socket.id;
                }
            }

            let gameid = game.gameId;

            dbo.dbQueryActiveQuestions(gameid, function(result) {
				
				let results=JSON.parse(JSON.stringify(result));
				
				// display first question
				let question = results[0].question;
				let answer1 = results[0].answer1;
				let answer2 = results[0].answer2;
				let answer3 = results[0].answer3;
				let answer4 = results[0].answer4;
				let correctAnswer = results[0].correct;
				let timeToAnswer = results[0].time;
                let question_id = results[0].question_id;
                // server clock of the question: the answer time is measured here (see playerAnswer)
                game.questionStart = Date.now();
                game.questionTime = timeToAnswer;
				
				console.log("question: " + question_id + ' / ' + question);
				//console.log("correctAnswer: " + correctAnswer);
				//console.log("timeToAnswer: " + timeToAnswer);

                let fPath = publicPath + '/pictures/' + gameid + '_' + question_id + '.png';
                console.log('path: ' + fPath);

                if (!checkFileExistsSync(fPath)) {
                    fPath = '';
                } else {
                    fPath = '../../pictures/' + gameid + '_' + question_id + '.png';
                    console.log('path: ' + fPath);
                }
				
				socket.emit('gameQuestions', { // vers hostgame
					q1: question,
					a1: answer1,
					a2: answer2,
					a3: answer3,
					a4: answer4,
					correct: correctAnswer,
					playersInGame: playerData.length,
                    playersAnswered: 0,
					time: timeToAnswer,
                    questionNum: 1,
                    totalQuestions: results.length,
                    gamePin: gamePin,
                    picture: fPath
				});
			});
		    
            io.to(game.pin).emit('gameStartedPlayer'); // lobby. all players with this pin. //When the host clicks start game, the player screen changes
            game.questionLive = true;
        }else{
            socket.emit('noGameFound');//No game was found, redirect user
        }
    });

    on('cancelGame', function(){
        console.log("on cancelGame"); // from HostGame
        let game = games.getGame(socket.id);
        if (game) {

            // host
            games.removeGame(socket.id);//Remove the game from games class
            console.log('Game ended with pin:', game.pin);

            let playersToRemove = players.getPlayers(game.hostId); //Getting all players in the game

            //For each player in the game
            for(let i = 0; i < playersToRemove.length; i++){
                players.removePlayer(playersToRemove[i].playerId); //Removing each player from player class
            }

            io.to(game.pin).emit('cancelHostPlayerGame'); // PlayerGame & HostGame
            socket.leave(game.pin); //Socket is leaving room
        }
    });


    // calculation before modal window (scores)
    on('appGetScores', function(){
        console.log("on appGetScores");

        let game = games.getGame(socket.id);
        if (!game) return; // only a host has a game
        let playersInGame = players.getPlayers(socket.id);

        // sort this table, descending order (b-a)
        playersInGame.sort((a, b) => b.score - a.score);

        io.to(game.pin).emit('hostModalScores', playersInGame);
    });
    
    on('timeUp', function(){ // from hostGame
        console.log("on timeUp");
        let game = games.getGame(socket.id);
        if (!game) return; // only a host has a game
        game.questionLive = false;
        let playerData = players.getPlayers(game.hostId);
        
        let gameQuestion = game.question;
        let gameid = game.gameId;

        dbo.dbQueryActiveQuestions(gameid, function(result) {
			
			let results=JSON.parse(JSON.stringify(result));
			let correctAnswer = results[gameQuestion - 1].correct;
            // for all players
            console.log('call questionOver, timeUp, on timeUp');
            io.to(game.pin).emit('questionOver', {"statut": "timeUp", playerData: playerData, "correct": correctAnswer, "playersAnswered": 0, "totalPlayers": 0})
            io.to(game.pin).emit('updatePlayersAnswered', { 
                playersInGame: playerData.length,
                playersAnswered: game.playersAnswered
            });
		});
    });

    on('nextQuestion', function(){
        console.log("on nextQuestion");
        if (!games.getGame(socket.id)) return; // only a host has a game
        let playerData = players.getPlayers(socket.id);
        //Reset players current answer to 0
        for(let i = 0; i < Object.keys(players.players).length; i++){
            if(players.players[i].hostId == socket.id){
                players.players[i].answer = 0;
            }
        }
        
        let game = games.getGame(socket.id);

        game.playersAnswered = 0;
        game.questionLive = true;
        game.question += 1;
        let gameid = game.gameId;
        let gamePin = (typeof game.pin == 'undefined')?0:game.pin;

        dbo.dbQueryActiveQuestions(gameid, function(result) {
			
			let results=JSON.parse(JSON.stringify(result));
				
			if(results.length >= game.question){
				console.log("nextQuestion::>=");
				let questionNum = game.question;
                questionNum = questionNum - 1;
				//console.log("Question number " + questionNum);
				let question = results[questionNum].question;
				let answer1 = results[questionNum].answer1;
				let answer2 = results[questionNum].answer2;
				let answer3 = results[questionNum].answer3;
				let answer4 = results[questionNum].answer4;
				let correctAnswer = results[questionNum].correct;
				let timeToAnswer = results[questionNum].time;
                let question_id = results[questionNum].question_id;
                game.questionStart = Date.now();
                game.questionTime = timeToAnswer;

				console.log("question: " + question_id + ' / ' + question);
				console.log("correctAnswer: " + correctAnswer);
				console.log("timeToAnswer: " + timeToAnswer);

                let fPath = publicPath + '/pictures/' + gameid + '_' + question_id + '.png';
                console.log('path: ' + fPath);

                if (!checkFileExistsSync(fPath)) {
                    fPath = '';
                } else {
                    fPath = '../../pictures/' + gameid + '_' + question_id + '.png';
                    console.log('path: ' + fPath);
                } 
				
                // pour host
                console.log('socket emit gameQuestions');
				socket.emit('gameQuestions', { // to host
					q1: question,
					a1: answer1,
					a2: answer2,
					a3: answer3,
					a4: answer4,
					correct: correctAnswer,
					playersInGame: playerData.length,
                    playersAnswered: 0,
					time: timeToAnswer,
                    questionNum: questionNum+1,
                    totalQuestions: results.length,
                    gamePin: gamePin,
                    picture: fPath
				});

                console.log('socket emit nextQuestionPlayer');
                io.to(game.pin).emit('nextQuestionPlayer', {currentQuestion: game.question, nbQuestions: game.nbQuestions});

			} else {
				let playersInGame = players.getPlayers(game.hostId);

				// sort array, descending order (b-a)
                playersInGame.sort((a, b) => b.score - a.score);
				//console.log(playersInGame);

                let tablevalues=[];
                for(let i = 0; i < playersInGame.length; i++){
                    //let values = [playersInGame[i].name, parseInt(gameid), Math.trunc(playersInGame[i].score), gamePin, game.hostId];
                    let values = {pseudo: playersInGame[i].name, quizz_id: parseInt(gameid), score: Math.trunc(playersInGame[i].score), pin: gamePin, host_id: game.hostId};
                    // il faut un objet et non un tableau !
                    tablevalues.push(values);
                }
                console.log(tablevalues);

                dbo.dbInsertScore(tablevalues, function(result) {
                    console.log(result);
                });

                console.log('partie terminée, appel de GameOver');
				io.to(game.pin).emit('GameOver', playersInGame); // players Game
			}
			
		});


        // all players

        // pourquoi appeler dans les 2 cas ?
        //io.to(game.pin).emit('nextQuestionPlayer', {currentQuestion: game.question, nbQuestions: game.nbQuestions});
    });

    //When the host starts the game

    on('startGame', () => {
        console.log("on startGame (gameLive = true)");
        let game = games.getGame(socket.id);//Get the game based on socket.id
        if (!game) return; // only a host has a game
        game.gameLive = true;
        socket.emit('gameStarted', game.hostId); //Tell host that game has started
    });

    on('updateTime', function(t){
        let game = games.getGame(socket.id);
        if (!game) return; // only a host has a game
        const seconds = Number(t);
        if (!Number.isFinite(seconds)) return;
        io.to(game.pin).emit('updateTimerClient', seconds);
    });
};
