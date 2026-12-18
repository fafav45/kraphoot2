//Import dependencies
const http = require('http');
const express = require('express');
const socketIO = require('socket.io');
const auth = require('./server/auth'); // Basic auth + signed session cookie (shared with socket.io)
const Config = require('./config');
const {publicPath} = require('./server/paths'); // also creates the temporary upload folder
const registerPageRoutes = require('./server/routes/pages');
const registerAdminRoutes = require('./server/routes/admin');
const registerExportRoutes = require('./server/routes/exports');
const registerImportRoutes = require('./server/routes/imports');
const registerSockets = require('./server/sockets');

console.log('---------------');
console.log('starting app.js');
console.log('---------------');

// Last-resort safety net: log instead of silently killing every running game.
// (Handlers are also protected one by one, see on() in server/sockets/index.js.)
process.on('uncaughtException', (err) => {
    console.error('uncaughtException:', err && err.stack ? err.stack : err);
});
process.on('unhandledRejection', (reason) => {
    console.error('unhandledRejection:', reason && reason.stack ? reason.stack : reason);
});

var app = express();
var server = http.createServer(app);

var io = socketIO(server);

/*
 io.emit :                      envoie à tous les clients (y compris le server)
 io.to(room).emit('')           envoie à tous les clients d'un canal particulier (gamePin par exemple). utilisé notemment pour envoyer vers host plutot q'au client en retour. pas de callback possible    
 socket.emit('')                send to sender client only or to server only
 socket.leave(room)
 socket.join(room)     
 socket : each individual connection
 io : group of sockets         
*/

// ------------------------------  setup  -------------------------------------

app.use(express.static(publicPath));

// Every state-changing request (POST...) must come from our own pages (CSRF protection):
// browsers send the credentials of a Basic auth session automatically, even from another site.
app.use((req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || auth.isSameOrigin(req.headers)) return next();
    console.log('cross-origin ' + req.method + ' refused: ' + req.originalUrl);
    res.status(403).type('text/plain').end('Forbidden: cross-origin request');
});

app.set('view engine', 'pug');

//Starting server on port 3000
server.listen(Config.kahootServerPort, () => {
    console.log("Server started on port " + Config.kahootServerPort);
});

/* *************** routes ************************/

registerAdminRoutes(app);
registerPageRoutes(app);
registerExportRoutes(app);
registerImportRoutes(app);

/* TODO
app.use((req, res) => { // à la fin, pour toutes les routes non trouvées
    res.status(404);
    res.json({
        error: "Page not found"
    });
});
*/

registerSockets(io);

// exported for the automated tests (test/)
module.exports = {app, server, io};
