const bcrypt = require('bcrypt');
const dbo = require('./kptdb');
const {isValidPassword, isValidUserName} = require('./validation');

// passwords are always hashed here, on the server (never log them nor their hash)
function hashPassword(password, callback) {
    bcrypt.hash(password, 10, callback);
}

function createUserAdmin(u, p, callback) {
    if (!isValidUserName(u) || !isValidPassword(p)) {
        return callback({changes: 0, err: 'Invalid username or password (empty, too long or username contains ":")'});
    }
    hashPassword(p, function(err, hash) {
        if (err) {
            console.error('bcrypt error:', err.message);
            return callback({changes: 0, err: 'Password hash error'});
        }
        dbo.dbInsertUser({username: u.trim(), password: hash}, (result) => {
            // result.changes : 0 = ko (result.err à afficher), 1 = ok
            console.log('createUserAdmin: changes=' + result.changes);
            callback(result);
        })
    });
}

module.exports = {hashPassword, createUserAdmin};
