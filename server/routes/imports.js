const fs = require('fs');
const formidable = require('formidable');
const sharp = require('sharp');
const csv = require('csv-parser');
const dbo = require('../kptdb');
const {requirePrivateAuth: privateMiddleware} = require('../auth');
const {uploadFolder} = require('../paths');
const {picturePath, removePicture} = require('../pictures');
const {cleanForLog} = require('../validation');
const {getManagedQuiz} = require('../quizAccess');
const {getAUthor, displayMessagePage, requireFetchHeader, jsonBody, sendJson} = require('../httpHelpers');

// CSV imports and question pictures (uploads go to tmp/uploads and are always deleted)
module.exports = function registerImportRoutes(app) {

    // POST /games
    app.post('/games', privateMiddleware, (req, res) => {
        console.log('/games (POST)');
        let form = new formidable.IncomingForm();
        form.multiples = false;
        form.maxFileSize = 50 * 1024 * 1024; // 50MB
            // uploadFolder
            form.uploadDir = uploadFolder;
            form.keepExtensions = true;
            console.log(form);

            const isFileValid = (fType) => {
                console.log("test ", fType);
                const validTypes = ["text/csv"];
                if (validTypes.indexOf(fType) === -1) {
                  return false;
                }
                return true;
            };

            form.parse(req, async (err, fields, files) => {

                console.log('files-->');
                console.log(files);
                if (err) {
                    console.log("Error parsing the files");
                    res.setHeader("Content-Type", "text/html; charset=utf-8");
                    res.status(400).end(displayMessagePage('Error', 'Error parsing the file...' ));
                    return;
                }

                const myFile = files.filetoupload && files.filetoupload[0];
                if (!myFile) {
                    res.setHeader("Content-Type", "text/html; charset=utf-8");
                    res.status(400).end(displayMessagePage('Error', 'No file received' ));
                    return;
                }
                console.log(myFile.originalFilename);
                console.log(myFile.newFilename);
                console.log(myFile.filepath);
                console.log(myFile.mimetype);

                const isValid = isFileValid(myFile.mimetype);

                if (!isValid) {
                    console.log('file is not valid');
                    res.setHeader("Content-Type", "text/html; charset=utf-8");
                    res.status(400).end(displayMessagePage('Error', 'File is not valid...' ));
                    fs.unlink(myFile.filepath, () => {});
                    return;
                }

                // on utilise myFile.filepath directement (voir fonction get /api/games/import)

                const results = [];
                const csvpath = myFile.filepath;
                let lignesLues = 0;

                fs.createReadStream(csvpath)
                .pipe(csv({ separator: ';'}))
                .on('data', (data) => results.push(data)) // ajoute l'objet au tableau
                .on('error', (e) => {
                    console.error(e);
                    fs.unlink(csvpath, () => {});
                    if (!res.headersSent) {
                        res.setHeader("Content-Type", "text/html; charset=utf-8");
                        res.status(400).end(displayMessagePage('Error', 'Invalid CSV file' ));
                    }
                })
                .on('end', () => {
                    fs.unlink(csvpath, () => {}); // temporary upload no longer needed
                    console.log(results);
                    lignesLues = results.length;
                    console.log(lignesLues + ' lignes lues');

                    if (lignesLues > 0) {
                        dbo.dbInsertGame(results, getAUthor(req), function(result) {


                            if (err) {
                                console.log(err);
                                res.setHeader("Content-Type", "text/html; charset=utf-8");
                                res.status(400).end(displayMessagePage('Error', 'Voir le log sur le serveur...' ));
                            } else {
                                console.log(result.changes + ' rows inserted');
                                res.setHeader("Content-Type", "text/html; charset=utf-8");
                                res.status(200).end(displayMessagePage('Success', lignesLues + ' lignes lues<br>' + result.changes + ' rows inserted' ));
                            }
                        });
                    } else {
                        res.setHeader("Content-Type", "text/html; charset=utf-8");
                        res.status(200).end(displayMessagePage('Success', 'Aucune ligne à traiter...' ));
                    }
              });
            });
    });

    // import questions (POST), acces depuis formulaire
    app.post('/questions', privateMiddleware,  (req, res) => {
        console.log('/questions');

        let form = new formidable.IncomingForm();
        form.multiples = false;
        form.maxFileSize = 50 * 1024 * 1024; // 50MB
        // uploadFolder
        form.uploadDir = uploadFolder;
        form.keepExtensions = true;
        console.log(form);

        const isFileValid = (fType) => {
            console.log("test ", fType);
            const validTypes = ["text/csv"];
            if (validTypes.indexOf(fType) === -1) {
                return false;
            }
            return true;
        };

        form.parse(req, async (err, fields, files) => {

            console.log(files);
            if (err) {
                console.log("Error parsing the file");
                res.setHeader("Content-Type", "text/html; charset=utf-8");
                res.status(400).end(displayMessagePage('Error', 'Error parsing the file...' ));
                return;
            }

            const myFile = files.filetoupload && files.filetoupload[0];
            if (!myFile) {
                res.setHeader("Content-Type", "text/html; charset=utf-8");
                res.status(400).end(displayMessagePage('Error', 'No file received' ));
                return;
            }
            console.log(myFile.originalFilename);
            console.log(myFile.newFilename);
            console.log(myFile.filepath);
            console.log(myFile.mimetype);

            const isValid = isFileValid(myFile.mimetype);

            if (!isValid) {
                // throes error if file isn't valid
                console.log('file is not valid');
                res.setHeader("Content-Type", "text/html; charset=utf-8");
                res.status(400).end(displayMessagePage('Error', 'file is not valid...' ));
                fs.unlink(myFile.filepath, () => {});
                return;
            }

            // on utilise myFile.filepath directement

            const results = [];
            const csvpath = myFile.filepath;
            let lignesLues = 0;
            fs.createReadStream(csvpath)
            .pipe(csv({ separator: ';'}))
            .on('data', (data) => {
            // console.log(data);
            // on retire "question_id", "image"
            delete data.question_id; // l'id est regenéré
            delete data.image; // on ne traite pas les images

            results.push(data); // tableau d'objets
            })
            .on('error', (e) => {
                console.error(e);
                fs.unlink(csvpath, () => {});
                if (!res.headersSent) {
                    res.setHeader("Content-Type", "text/html; charset=utf-8");
                    res.status(400).end(displayMessagePage('Error', 'Invalid CSV file' ));
                }
            })
            .on('end', () => {
                fs.unlink(csvpath, () => {}); // temporary upload no longer needed
                console.log(results);
                lignesLues = results.length;
                console.log(lignesLues + ' lignes lues');

                if (results.length > 0) {
                    // the whole file is checked before the first insertion: one foreign or invalid quizz_id refuses everything
                    const allowed = new Map();
                    const user = getAUthor(req);
                    const refused = results.findIndex((row) => {
                        const text = String(row.quizz_id === undefined ? '' : row.quizz_id).trim();
                        if (!/^\d{1,9}$/.test(text)) return true;
                        const quizId = parseInt(text, 10);
                        if (!allowed.has(quizId)) allowed.set(quizId, !!getManagedQuiz(user, quizId));
                        row.quizz_id = quizId;
                        return !allowed.get(quizId);
                    });
                    if (refused !== -1) {
                        console.log('questions import refused at line ' + (refused + 1));
                        res.setHeader("Content-Type", "text/html; charset=utf-8");
                        res.status(403).end(displayMessagePage('Error', 'Ligne ' + (refused + 1) + ' : quizz_id invalide ou quiz qui ne vous appartient pas. Rien n\'a été importé.'));
                        return;
                    }
                    dbo.dbInsertQuestion(results, function(result) {
                       console.log('total question inserted: ', result.changes);
                       res.setHeader("Content-Type", "text/html; charset=utf-8");
                       res.status(200).end(displayMessagePage('Success', lignesLues + ' lignes lues<br>' + result.changes + ' rows inserted'));
                    });
                } else {
                    res.setHeader("Content-Type", "text/html");
                    res.status(200).end(displayMessagePage('Success', 'Aucune ligne à traiter...' ));
                }
          });
        });
    });

    app.post('/uploadFileAction', privateMiddleware, (req, res) => {
        console.log('/uploadFileAction');

        const form = new formidable.IncomingForm({
            uploadDir: uploadFolder,
            keepExtensions: false,
            maxFiles: 1,
            maxFileSize: 5 * 1024 * 1024 // 5MB
        });
        const validTypes = ["image/jpeg", "image/jpg", "image/png"];

        form.parse(req, (err, fields, files) => {
            // temporary files are always removed, whatever happens
            const removeTmp = () => {
                Object.values(files || {}).flat().forEach((f) => {
                    if (f && f.filepath) fs.unlink(f.filepath, () => {});
                });
            };
            const reply = (status, title, msg) => {
                // the quiz editor sends the picture with fetch (X-Requested-With) and shows the answer in its page
                if (req.get('X-Requested-With') === 'fetch') return sendJson(res, status, {ok: status < 400, message: msg});
                res.setHeader("Content-Type", "text/html; charset=utf-8");
                res.status(status).end(displayMessagePage(title, msg));
            };
            const fail = (status, msg) => {
                removeTmp();
                reply(status, 'Error', msg);
            };

            if (err) {
                console.log("Error parsing the files");
                return fail(400, 'Error parsing the files');
            }

            // ids come from the client: only plain integers are accepted (they end up in a file name)
            const field = (v) => Array.isArray(v) ? v[0] : v;
            const quizIdText = String(field(fields.quizId) || '').trim();
            const questionIdText = String(field(fields.questionId) || '').trim();
            if (!/^\d{1,9}$/.test(quizIdText) || !/^\d{1,9}$/.test(questionIdText)) {
                return fail(400, 'Invalid quiz or question id');
            }
            const quizId = parseInt(quizIdText, 10);
            const questionId = parseInt(questionIdText, 10);

            // the user must be allowed to manage this quiz, and the question must belong to it
            if (!getManagedQuiz(getAUthor(req), quizId)) {
                return fail(403, 'Quiz not found or not allowed');
            }
            let questionFound = false;
            dbo.dbQueryAllQuestions((rows) => {
                questionFound = (rows || []).some((q) => q.quizz_id === quizId && q.question_id === questionId);
            });
            if (!questionFound) {
                return fail(404, 'Question not found in this quiz');
            }

            const myFile = files && files.filetoupload && files.filetoupload[0];
            if (!myFile) {
                return fail(400, 'No file received');
            }
            console.log(cleanForLog(myFile.originalFilename), myFile.mimetype, myFile.size);
            if (validTypes.indexOf(myFile.mimetype) === -1) {
                console.log('file is not valid');
                return fail(400, 'file is not valid');
            }

            // the target name is built from validated integers only (the client file name is never used)
            const newFilePath = picturePath(quizId, questionId);
            sharp(myFile.filepath)
                .resize(null, 500)
                .png()
                .toFile(newFilePath)
                .then(() => {
                    removeTmp();
                    reply(200, 'Success', 'File uploaded');
                })
                .catch((err2) => {
                    console.error(err2.stack);
                    fail(400, 'file is not a valid image');
                });
        });
    });

    // Removes the picture of a question (JSON body {quizId, questionId}); same checks as the upload
    app.post('/deleteQuestionPicture', privateMiddleware, requireFetchHeader, jsonBody, (req, res) => {
        console.log('/deleteQuestionPicture');
        const {quizId, questionId} = req.body || {};
        if (!Number.isInteger(quizId) || !Number.isInteger(questionId) || quizId < 0 || questionId < 0) {
            return sendJson(res, 400, {ok: false, message: 'Invalid quiz or question id'});
        }
        if (!getManagedQuiz(getAUthor(req), quizId)) {
            return sendJson(res, 403, {ok: false, message: 'Quiz not found or not allowed'});
        }
        if (!removePicture(quizId, questionId)) {
            return sendJson(res, 404, {ok: false, message: 'No picture for this question'});
        }
        sendJson(res, 200, {ok: true, message: 'Picture removed'});
    });
};