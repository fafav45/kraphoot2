class Players {
    constructor () {
        this.players = [];
    }
    addPlayer(hostId, playerId, name, score=0, pin, answer, gameData){
        let player = {hostId, playerId, name, score, pin, answer, gameData};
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
    getPlayer(playerId){
        return this.players.filter((player) => player.playerId === playerId)[0]
    }
    getPlayers(hostId){
        return this.players.filter((player) => player.hostId === hostId);
    }
}

module.exports = {Players};