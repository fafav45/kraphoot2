// Live game state, kept in memory (lost on restart). Shared by the routes and the socket handlers.
const {LiveGames} = require('./utils/liveGames');
const {Players} = require('./utils/players');

const games = new LiveGames();
const players = new Players();

module.exports = {games, players};
