const express = require('express');

// Extra protection for the destructive admin actions: a custom header can not be sent by a
// cross-site HTML form, and triggers a CORS preflight for cross-site scripts.
function requireFetchHeader(req, res, next) {
    if (req.get('X-Requested-With') !== 'fetch') {
        return res.status(400).json({ ok: false, message: 'Missing X-Requested-With header' });
    }
    next();
}

// logged-in user, set by the auth middlewares (auth.js) on every protected route
function getAUthor(req) {
    return req.kptUser;
}

const jsonBody = express.json({limit: '10kb'});

function sendJson(res, status, body) {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.status(status).end(JSON.stringify(body));
}

function displayMessagePage(title, msg) {
    let str = `
<!DOCTYPE html>
<html>
<head>
    <title>Kraphoot</title>
    <link rel = "stylesheet" href = "/css/nobackground.css">
    <link rel = "stylesheet" href = "/css/common.css">
    <link rel = "stylesheet" href = "/css/host.css">
    <link href="https://fonts.googleapis.com/css?family=Montserrat" rel="stylesheet">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body>
    <main id="myContainer" class="MainContainer">
        <h1 id = "mainTitle" class="title">Kraphoot Administration</h1>
        <h3 id = "title" class="title">${title}</h3>
        <div class="cadre" style="border: 1px solid;width: 80%;margin: auto;">
            <p id="kptmsg">${msg}</p>
        </div>
        <h4 id="subtitle" class="subtitle"><a class="link subtitle" href="javascript:history.back()">Page précédente</a></h4>
    </main>
</body>
</html>
    `;
    return str;
}

module.exports = {requireFetchHeader, getAUthor, jsonBody, sendJson, displayMessagePage};
