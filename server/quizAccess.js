const auth = require('./auth');
const dbo = require('./kptdb');

/* a user may read / edit / host a quiz if he is its author, or admin. Returns the quiz row or null */
function getManagedQuiz(user, id) {
    if (!user) return null;
    const quizId = parseInt(id, 10);
    if (!Number.isInteger(quizId)) return null;
    let quiz = null;
    dbo.dbQueryGame(quizId, (row) => { if (row && row.id !== undefined) quiz = row; });
    if (!quiz) return null;
    return (user === auth.ADMIN_USER || quiz.username === user) ? quiz : null;
}

module.exports = {getManagedQuiz};
