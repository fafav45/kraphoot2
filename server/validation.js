// bcrypt only uses the first 72 bytes of a password
function isValidPassword(p) {
    return typeof p === 'string' && p.length > 0 && Buffer.byteLength(p, 'utf8') <= 72;
}

function isValidUserName(u) {
    return typeof u === 'string' && u.trim().length > 0 && u.length <= 64 && !u.includes(':');
}

function isNonEmptyString(s, maxLength) {
    return typeof s === 'string' && s.trim().length > 0 && s.length <= maxLength;
}

// strips control characters (log injection) and limits the size of client supplied text before logging it
function cleanForLog(s) {
    return String(s).replace(/[\x00-\x1f\x7f]/g, ' ').slice(0, 200);
}

module.exports = {isValidPassword, isValidUserName, isNonEmptyString, cleanForLog};
