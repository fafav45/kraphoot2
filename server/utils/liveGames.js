// Games in progress, in memory. Every game is identified by the socket id of its host (hostId).
// The state of a game is only modified through the methods below (never game.xxx = ... from outside).
class LiveGames {
    constructor () {
        this.games = [];
    }
    //addGame(pin, hostId, gameLive, gameId, nbQuestions, playersAnswered, question, questionLive, gameData){
    addGame(pin, hostId, gameLive, gameId, nbQuestions, playersAnswered, question, questionLive, username, gameData){
        //let game = {pin, hostId, gameLive, gameId, nbQuestions, playersAnswered, question, questionLive, gameData};
        let game = {pin, hostId, gameLive, gameId, nbQuestions, playersAnswered, question, questionLive, username, gameData};
        this.games.push(game);
        return game;
    }
    removeGame(hostId){
        let game = this.getGame(hostId);
        
        if(game){
            this.games = this.games.filter((game) => game.hostId !== hostId);
        }
        return game;
    }
    getGame(hostId){
        return this.games.filter((game) => game.hostId === hostId)[0]
    }
    // the pin sent by a client may be a string: loose comparison on purpose
    getGameByPin(pin){
        return this.games.find((game) => game.pin == pin);
    }
    // The host changes page, so its socket id changes. Returns the game, or undefined if there is none.
    changeHost(oldHostId, newHostId){
        let game = this.getGame(oldHostId);
        if(game){
            game.hostId = newHostId;
        }
        return game;
    }
    // the host starts the game (the lobby is closed)
    startGame(hostId){
        let game = this.getGame(hostId);
        if(game){
            game.gameLive = true;
        }
        return game;
    }
    // a question accepts answers (true) or is over (false)
    setQuestionLive(hostId, live){
        let game = this.getGame(hostId);
        if(game){
            game.questionLive = live;
        }
        return game;
    }
    // moves on to the next question: no answer yet, the question accepts answers
    nextQuestion(hostId){
        let game = this.getGame(hostId);
        if(game){
            game.playersAnswered = 0;
            game.questionLive = true;
            game.question += 1;
        }
        return game;
    }
    // server clock of the current question: the answer time is measured against it (seconds).
    // startedAt (ms since epoch) is now, except in the tests.
    setQuestionClock(hostId, seconds, startedAt = Date.now()){
        let game = this.getGame(hostId);
        if(game){
            game.questionStart = startedAt;
            game.questionTime = seconds;
        }
        return game;
    }
    // a player answered the current question; returns the number of players who answered
    countAnswer(hostId){
        let game = this.getGame(hostId);
        if(game){
            game.playersAnswered += 1;
            return game.playersAnswered;
        }
        return 0;
    }
    // true the first time it is called for the current question, false afterwards
    // (a question can end in two ways, but the ranking must be done only once)
    markRanked(hostId){
        let game = this.getGame(hostId);
        if(!game || game.rankedQuestion === game.question){
            return false;
        }
        game.rankedQuestion = game.question;
        return true;
    }
    clear(){
        this.games = [];
    }
}

module.exports = {LiveGames};
