const path = require('path');
const fs = require('fs');

const root = path.join(__dirname, '..');

const publicPath = path.join(root, 'public');
const privatePath = path.join(root, 'private');
const adminPath = path.join(root, 'admin');
// temporary uploads: must NOT be under public/ (that folder is served as static files)
const uploadFolder = path.join(root, 'tmp', 'uploads');
fs.mkdirSync(uploadFolder, { recursive: true });
const pictureFolder = path.join(root, 'public', 'pictures');

module.exports = {publicPath, privatePath, adminPath, uploadFolder, pictureFolder};
