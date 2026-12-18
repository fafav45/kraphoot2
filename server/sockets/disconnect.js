const {games, players} = require('../state');

// When a host or player leaves the site
module.exports = function registerDisconnectHandler({io, socket, on}) {

    // When a host or player leaves the site

    on('disconnect', () => { 
        console.log('client disconnected');
        let game = games.getGame(socket.id); //Finding game with socket.id
        //If a game hosted by that id is found, the socket disconnected is a host
        if(game){
            //Checking to see if host was disconnected or was sent to game view
            if(game.gameLive == false){
                games.removeGame(socket.id);//Remove the game from games class
                console.log('gameLive=false, Game ended with pin:', game.pin);

                let playersToRemove = players.getPlayers(game.hostId); //Getting all players in the game

                //For each player in the game
                for(let i = 0; i < playersToRemove.length; i++){
                    players.removePlayer(playersToRemove[i].playerId); //Removing each player from player class
                }

                io.to(game.pin).emit('hostDisconnect'); //Send player back to 'join' screen
                socket.leave(game.pin); //Socket is leaving room
            }
        }else{
            //No game has been found, so it is a player socket that has disconnected
            var player = players.getPlayer(socket.id); //Getting player with socket.id
            //If a player has been found with that id
            if(player){
                let hostId = player.hostId;//Gets id of host of the game
                let game = games.getGame(hostId);//Gets game data with hostId
                if (!game) {
                    // the game does not exist anymore: just forget the player
                    players.removePlayer(socket.id);
                    return;
                }
                let pin = game.pin;//Gets the pin of the game
                
                if(game.gameLive == false){
                    players.removePlayer(socket.id);//Removes player from players class
                    let playersInGame = players.getPlayers(hostId);//Gets remaining players in game

                    io.to(pin).emit('updatePlayerLobby', playersInGame);//Sends data to host to update screen
                    console.log('disconnect::updatePlayerLobby::Sending host player data to display');
                    socket.leave(pin); //Player is leaving the room
            
                }
            }
        }
    });
};
