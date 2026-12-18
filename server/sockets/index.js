const auth = require('../auth');
const {cleanForLog} = require('../validation');
const registerHostHandlers = require('./host');
const registerPlayerHandlers = require('./player');
const registerDisconnectHandler = require('./disconnect');
const registerQuizHandlers = require('./quiz');

module.exports = function registerSockets(io) {

    /*
     * socket.io authentication.
     * Players are anonymous (socket.kptUser = null). Hosts and quiz authors are identified by the signed
     * session cookie that auth.js sets when they load a protected page (/host, /create, ...).
     * Never trust a user name / author sent by the client in an event: use socket.kptUser.
     */
    io.use((socket, next) => {
        // refuse cross-site connections (browsers always send Origin or Referer)
        if (!auth.isSameOrigin(socket.handshake.headers)) {
            console.log('socket refused: cross-origin');
            return next(new Error('cross-origin connection refused'));
        }
        socket.kptUser = auth.getSessionUser(socket.handshake.headers.cookie);
        next();
    });

    //When a connection to server is made from client
    io.on('connection', (socket) => {

        console.log('client connected' + (socket.kptUser ? ' (user: ' + socket.kptUser + ')' : ''));

        /*
         * Every event handler is registered with on() instead of socket.on(): an exception raised by a
         * malformed or unexpected event (unknown game, missing field...) is logged and ignored,
         * instead of stopping the whole server and every running game.
         */
        function on(event, handler) {
            socket.on(event, function(...args) {
                try {
                    handler.apply(this, args);
                } catch (err) {
                    console.error('socket handler "' + event + '" failed:', err && err.stack ? err.stack : err);
                }
            });
        }

        // clients may call events without acknowledgement callback
        function ack(callback, value) {
            if (typeof callback === 'function') callback(value);
        }

        let handshake = socket.handshake;

        // The Referer is optional (absent for non browser clients): never assume it exists
        let refererUrl = null;
        try {
            refererUrl = new URL(handshake.headers.referer);
        } catch (e) { /* no or invalid Referer */ }
        console.log('referer:', handshake.headers.referer);

        const refererPin = refererUrl ? refererUrl.searchParams.get('pin') : null;
        if (refererPin !== null) {
            console.log('emit updatePin: ' + cleanForLog(refererPin));
            socket.emit('updatePin', refererPin, function() {
                console.log('retour');
            }
            ); // send back pin to connected client, if pin is provided
        }

        const ctx = {io, socket, on, ack, handshake};
        registerHostHandlers(ctx);
        registerPlayerHandlers(ctx);
        registerDisconnectHandler(ctx);
        registerQuizHandlers(ctx);
    }); // io
};
