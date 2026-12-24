const fs = require('fs');
const path = require('path');
const {pictureFolder} = require('./paths');

// The picture of a question is the file <quizId>_<questionId>.png in the picture folder: there is no database column.
// Both ids must be integers (they end up in a file name).
function picturePath(quizId, questionId) {
    if (!Number.isInteger(quizId) || !Number.isInteger(questionId) || quizId < 0 || questionId < 0) return null;
    return path.join(pictureFolder, quizId + '_' + questionId + '.png');
}

function pictureExists(quizId, questionId) {
    const file = picturePath(quizId, questionId);
    return !!file && fs.existsSync(file);
}

// Removes the picture of a question; returns true if a file was deleted (nothing to delete is not an error)
function removePicture(quizId, questionId) {
    const file = picturePath(quizId, questionId);
    if (!file) return false;
    try {
        fs.unlinkSync(file);
        return true;
    } catch (e) {
        return false;
    }
}

// URL of the picture as sent to the host browser, or '' when the question has no picture
function pictureUrl(quizId, questionId) {
    return pictureExists(quizId, questionId) ? '../../pictures/' + quizId + '_' + questionId + '.png' : '';
}

module.exports = {picturePath, pictureExists, removePicture, pictureUrl};