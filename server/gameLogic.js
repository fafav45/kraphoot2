const crypto = require('crypto');
const fs = require('fs');
const {games, players} = require('./state');

// Answers are accepted a little after the end of the question (network latency, host timer drift)
const ANSWER_GRACE_SECONDS = 2;

// 5 digits PIN, unique among the games currently in memory (null if none could be found)
function newGamePin() {
    for (let i = 0; i < 100; i++) {
        const pin = crypto.randomInt(10000, 100000);
        if (!games.getGameByPin(pin)) return pin;
    }
    return null;
}

function scoreCalculation(socketId, questionPoints, totalTime, remainingTime) {
    console.log("fn scoreCalculation");
    //let ellapsedTime = totalTime - remainingTime;
    // between 0 and 1, whatever the time given
    let bonusPercentage = totalTime > 0 ? Math.min(1, Math.max(0, remainingTime / totalTime)) : 0;

    // affichage temporaire
    console.log("totalTime: " + totalTime);
    //console.log("remainingTime: " + remainingTime);
    console.log("bonusPercentage: " + bonusPercentage + " %");
    console.log("questionPoints: " + questionPoints);

    // 1s pour repondre sur 10 : ellapsed=90%
    let bonus = Math.trunc(bonusPercentage * questionPoints);
    //console.log("fn bonus: " + bonus);

    return bonus;
}

// Ranks the players of a game at the end of a question. A question can end in two ways (all players
// answered, host timer) so the ranking is done only once per question: previousRank would be lost otherwise.
function updateRanksOnce(game) {
    if (games.markRanked(game.hostId)) players.updateRanks(game.hostId);
}

// A question may have several correct answers. They are stored in the INTEGER column `correct` as the
// digits of the answers: 2 = answer 2, 13 = answers 1 and 3. Also accepts "1,3" / "1 3" typed in the editor.
// Returns the sorted list of distinct answers (1-4), or null if the value is invalid.
function parseCorrectAnswers(value) {
    const text = (value === undefined || value === null) ? '' : String(value).trim();
    if (!/^[1-4]([\s,;]*[1-4])*$/.test(text)) return null;
    return [...new Set(text.match(/[1-4]/g).map(Number))].sort();
}

// list of answers -> value stored in the database (13 for [1, 3])
function correctAnswersToInt(list) {
    return Number(list.join(''));
}

function checkFileExistsSync(filepath){
    let flag = true;
    try{
      fs.accessSync(filepath, fs.constants.F_OK);
    }catch(e){
      flag = false;
    }
    return flag;
}

module.exports = {ANSWER_GRACE_SECONDS, newGamePin, scoreCalculation, updateRanksOnce, parseCorrectAnswers, correctAnswersToInt, checkFileExistsSync};
