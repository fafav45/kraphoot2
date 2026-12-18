const dbo = require('../kptdb');
const {isNonEmptyString, cleanForLog} = require('../validation');
const {getManagedQuiz} = require('../quizAccess');

// Quiz creation / edition (author or admin only), and client side log
module.exports = function registerQuizHandlers({socket, on, ack}) {

    //Give user game names data

    on('requestDbGame', (id, callback) => {
        console.log("on requestDbGame, id:", cleanForLog(id));

        // only the author of the quiz (or admin) may read it for edition
        const quiz = getManagedQuiz(socket.kptUser, id);
        if (!quiz) return ack(callback, null);
        ack(callback, JSON.parse(JSON.stringify(quiz)));
    });

    // the author name sent by the client is ignored: a user only gets his own quizzes
    on('requestDbNames', (author, callback) => {
        console.log("on requestDbNames: " + socket.kptUser);

        if (!socket.kptUser) return ack(callback, []);
        dbo.dbQueryAllActiveGamesOfUser(socket.kptUser, function(result) {
            ack(callback, JSON.parse(JSON.stringify(result || [])));
        }); 
    });

    // contains the correct answers: only for the author of the quiz (or admin), never for players
    on('requestDbQuestions', (id, callback) => {
        console.log("on requestDbQuestions,id=" + cleanForLog(id));

        const quiz = getManagedQuiz(socket.kptUser, id);
        if (!quiz) return ack(callback, []);
        dbo.dbQueryActiveQuestions(quiz.id, function(result) {
            ack(callback, JSON.parse(JSON.stringify(result || [])));
        });
    });


    /*
     * Quiz creation / edition: data comes from the browser, it is validated and copied field by field.
     * Returns the sanitized question, or null if it is invalid.
     */
    function sanitizeQuestion(q) {
        if (!q || typeof q !== 'object') return null;
        // quizCreator.js sends answer1..answer4, edit.js sends answers[]
        const answers = Array.isArray(q.answers) ? q.answers : [q.answer1, q.answer2, q.answer3, q.answer4];
        if (answers.length !== 4 || !answers.every((a) => typeof a === 'string' && a.length <= 500)) return null;
        if (!isNonEmptyString(q.question, 1000)) return null;

        const intInRange = (value, min, max, fallback) => {
            const n = parseInt(value, 10);
            if (Number.isNaN(n)) return fallback;
            return (n >= min && n <= max) ? n : null;
        };
        const correct = intInRange(q.correct, 1, 4, null);
        const time = intInRange(q.timeToAnswer !== undefined ? q.timeToAnswer : q.time, 1, 600, null);
        const points = intInRange(q.points, 0, 100000, null);
        const morepoints = intInRange(q.bonus !== undefined ? q.bonus : q.morepoints, 0, 1, null);
        const active = intInRange(q.active, 0, 1, 1);
        const ordre = intInRange(q.ordre, 0, 1000000, 1);
        if ([correct, time, points, morepoints, active, ordre].includes(null)) return null;

        return {
            'question': q.question.trim(),
            'answer1': answers[0].trim(), 'answer2': answers[1].trim(),
            'answer3': answers[2].trim(), 'answer4': answers[3].trim(),
            'correct': correct, 'time': time, 'points': points, 'morepoints': morepoints,
            'active': active, 'ordre': ordre
        };
    }

    // new quizz
	
    on('newQuiz', (data) => {
        console.log("on newQuiz");

        // the author is the logged-in user, not the "author" field sent by the browser
        if (!socket.kptUser) {
            console.log('newQuiz refused: not logged in');
            return socket.emit('sessionExpired'); // the page reloads and the browser authenticates again
        }
        if (!data || !isNonEmptyString(data.name, 200) || !Array.isArray(data.questions)
            || data.questions.length === 0 || data.questions.length > 200) {
            return console.log('newQuiz refused: invalid quiz');
        }
        const questions = data.questions.map(sanitizeQuestion);
        if (questions.includes(null)) return console.log('newQuiz refused: invalid question');

        const quiz = {
            name: data.name.trim(),
            description: typeof data.description === 'string' ? data.description.trim().slice(0, 2000) : '',
            author: socket.kptUser,
            questions: questions
        };

        dbo.dbInsertGameQuestions(quiz, function(result) {
            if(result.gameId > 0) 
                socket.emit('startGameFromCreator', result.gameId)
            else console.log('return code ', 0);
            // TODO : renvoyer vers une page !
        });
    });

    on('updateQuizz', function(data){
        console.log("on updateQuizz");

        // only the author of the quiz (or admin) may modify it
        const quiz = getManagedQuiz(socket.kptUser, data && data.id);
        if (!quiz) {
            console.log('updateQuizz refused (user: ' + socket.kptUser + ')');
            if (!socket.kptUser) socket.emit('sessionExpired');
            return;
        }
        if (!isNonEmptyString(data.name, 200) || !Array.isArray(data.questions) || data.questions.length > 200) {
            return console.log('updateQuizz refused: invalid quiz');
        }
        const questionsArray = data.questions;
        const sanitized = questionsArray.map(sanitizeQuestion);
        if (sanitized.includes(null)) return console.log('updateQuizz refused: invalid question');

        const quizId = quiz.id;
        const newQuizzName = data.name.trim();
        const newQuizzDescription = typeof data.description === 'string' ? data.description.trim().slice(0, 2000) : '';

        // 1 - update game
        // `kahootgames` (`id`, `name`, `description`)
        dbo.dbUpdateGame({'id': quizId, 'name': newQuizzName, 'description': newQuizzDescription}, function(result) {
            console.log('total updated games: ', result.changes);
        });
        
        // 2 - update questions
        let iChangedQuestions = 0;
        for(let i = 0; i < questionsArray.length; i++){

            const question_id = parseInt(questionsArray[i].id, 10);
            const op = questionsArray[i].operation;

            if (op == 'update' && Number.isInteger(question_id)) {

                // on passe un tableau avec un objet; quizz_id: the question must belong to this quiz
                const dataArray = [Object.assign({}, sanitized[i], {'question_id': question_id, 'quizz_id': quizId})];

                dbo.dbUpdateQuestion(dataArray, function(result) {
                    console.log('total questions updated: ', result.changes);
                    
                    if(result.changes >= 0) {
                        iChangedQuestions += result.changes; 
                    } else {
                        console.error('No row updated, error');
                    }
                });

            } else {
                console.log('insert new question');

                // on passe un tableau d'objets
                const dataArray = [Object.assign({}, sanitized[i], {'quizz_id': quizId})];

                dbo.dbInsertQuestion(dataArray, function(result) {
                    console.log('total question inserted: ', result.changes);
                    if (result.changes > 0 )
                        iChangedQuestions += result.changes; 
                });
                
            }
        }

        console.log('affectedRows (Question): ', iChangedQuestions);
        socket.emit('startGameFromEditor', quizId);

    }); // updateQuizz

    on('serverLog', function(client, msg){
        console.log('on App ' + cleanForLog(client) + ' : ' + cleanForLog(msg));
    });
};
