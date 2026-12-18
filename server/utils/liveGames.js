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
}

module.exports = {LiveGames};