const crypto = require('crypto');
const fs = require('fs');
const {games} = require('./state');

// Answers are accepted a little after the end of the question (network latency, host timer drift)
const ANSWER_GRACE_SECONDS = 2;

// 5 digits PIN, unique among the games currently in memory (null if none could be found)
function newGamePin() {
    for (let i = 0; i < 100; i++) {
        const pin = crypto.randomInt(10000, 100000);
        if (!games.games.some((g) => g.pin === pin)) return pin;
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

function checkFileExistsSync(filepath){
    let flag = true;
    try{
      fs.accessSync(filepath, fs.constants.F_OK);
    }catch(e){
      flag = false;
    }
    return flag;
}

module.exports = {ANSWER_GRACE_SECONDS, newGamePin, scoreCalculation, checkFileExistsSync};
