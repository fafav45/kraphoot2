// Players of the games in progress, in memory. Every player belongs to a game through hostId
// (socket id of the host) and is identified by playerId (his own socket id).
// The state of a player is only modified through the methods below (never player.xxx = ... from outside).
class Players {
    constructor () {
        this.players = [];
    }
    addPlayer(hostId, playerId, name, score=0, pin, answer, gameData){
        // rank: current place (1 = first), previousRank: place at the previous ranking; null until computed
        let player = {hostId, playerId, name, score, pin, answer, gameData, rank: null, previousRank: null};
        this.players.push(player);
        return player;
    }
    removePlayer(playerId){
        let player = this.getPlayer(playerId);
        
        if(player){
            this.players = this.players.filter((player) => player.playerId !== playerId);
        }
        return player;
    }
    // removes all the players of a game (cancelled or ended); returns the removed players
    removeGamePlayers(hostId){
        let removed = this.getPlayers(hostId);
        this.players = this.players.filter((player) => player.hostId !== hostId);
        return removed;
    }
    getPlayer(playerId){
        return this.players.filter((player) => player.playerId === playerId)[0]
    }
    getPlayers(hostId){
        return this.players.filter((player) => player.hostId === hostId);
    }
    // The host changes page, so its socket id changes: the players follow their game.
    changeHost(oldHostId, newHostId){
        this.getPlayers(oldHostId).forEach((player) => { player.hostId = newHostId; });
    }
    // The player changes page, so his socket id changes. Returns the player, or undefined if unknown.
    changePlayerId(oldPlayerId, newPlayerId){
        let player = this.getPlayer(oldPlayerId);
        if(player){
            player.playerId = newPlayerId;
        }
        return player;
    }
    // answer of the player to the current question (1-4)
    setAnswer(playerId, answer){
        let player = this.getPlayer(playerId);
        if(player){
            player.answer = answer;
        }
        return player;
    }
    // new question: nobody has answered yet
    resetAnswers(hostId){
        this.getPlayers(hostId).forEach((player) => { player.answer = 0; });
    }
    // returns the new score, or undefined if the player is unknown
    addScore(playerId, points){
        let player = this.getPlayer(playerId);
        if(player){
            player.score += points;
            return player.score;
        }
        return undefined;
    }
    // Updates rank / previousRank of the players of a game. Players with the same score share the same
    // place and the next place is not skipped (1, 2, 2, 3). Returns the players sorted by rank.
    updateRanks(hostId){
        const sorted = this.getPlayers(hostId).sort((a, b) => b.score - a.score);
        let rank = 0;
        sorted.forEach((player, i) => {
            if (i === 0 || player.score < sorted[i - 1].score) rank += 1;
            player.previousRank = player.rank;
            player.rank = rank;
        });
        return sorted;
    }
    clear(){
        this.players = [];
    }
}

module.exports = {Players};
