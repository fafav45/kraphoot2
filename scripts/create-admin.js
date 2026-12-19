/*
 * Creates a user (default: admin) from the command line, or resets its password (and reactivates it)
 * if it already exists. Replaces the old public GET /inituser route.
 *
 *   PowerShell : $env:KRAPHOOT_PASSWORD='xxxx'; node scripts/create-admin.js [username]
 *   bash       : KRAPHOOT_PASSWORD='xxxx' node scripts/create-admin.js [username]
 *
 * The password is read from the environment so it does not end up in the shell history as an argument.
 */
const bcrypt = require('bcrypt');
const dbo = require('../server/kptdb');

const username = process.argv[2] || 'admin';
const password = process.env.KRAPHOOT_PASSWORD;

if (!password) {
    console.error('Set KRAPHOOT_PASSWORD in the environment first (see header of this file).');
    process.exit(1);
}

bcrypt.hash(password, 10, (err, hash) => {
    if (err) {
        console.error(err);
        process.exit(1);
    }
    // existing user first: reset its password and make sure it is active (no INSERT, so no duplicate key)
    dbo.updateDbUserPassword({ username: username, password: hash }, (pwdResult) => {
        if (pwdResult.err) {
            console.error('password not updated: ' + pwdResult.err);
            process.exit(1);
        }
        if (pwdResult.changes === 1) {
            dbo.updateDbUserActive({ userName: username, active: 1 }, (activeResult) => {
                if (activeResult.changes !== 1) {
                    console.error('user not reactivated: ' + activeResult.err);
                    process.exit(1);
                }
                console.log('user already existed, password reset: ' + username);
            });
            return;
        }
        // unknown user: create it
        dbo.dbInsertUser({ username: username, password: hash }, (result) => {
            if (result.changes === 1) {
                console.log('user created: ' + username);
            } else {
                console.error('user not created: ' + result.err);
                process.exit(1);
            }
        });
    });
});
