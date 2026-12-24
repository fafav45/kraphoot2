const auth = require('./auth');
const dbo = require('./kptdb');

/*
 * A user may read / edit a quiz if he is its author, or admin. Returns the quiz row or null.
 * A deleted quiz (active=0) is only visible to admin, who can bring it back; it is hidden from its author.
 * Hosting a game also requires an active quiz, even for admin (see isActiveQuiz and host-join).
 */
function getManagedQuiz(user, id) {
    if (!user) return null;
    const quizId = parseInt(id, 10);
    if (!Number.isInteger(quizId)) return null;
    let quiz = null;
    dbo.dbQueryGame(quizId, (row) => { if (row && row.id !== undefined) quiz = row; });
    if (!quiz) return null;
    if (user === auth.ADMIN_USER) return quiz;
    return (quiz.username === user && isActiveQuiz(quiz)) ? quiz : null;
}

function isActiveQuiz(quiz) {
    return !!quiz && Number(quiz.active) === 1;
}

module.exports = {getManagedQuiz, isActiveQuiz};
