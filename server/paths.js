const path = require('path');
const fs = require('fs');

const root = path.join(__dirname, '..');

const publicPath = path.join(root, 'public');
const privatePath = path.join(root, 'private');
const adminPath = path.join(root, 'admin');
// temporary uploads: must NOT be under public/ (that folder is served as static files)
const uploadFolder = path.join(root, 'tmp', 'uploads');
fs.mkdirSync(uploadFolder, { recursive: true });
// question pictures, served as static files (KRAPHOOT_PICTURE_PATH is for the tests only: they never touch public/pictures)
const pictureFolder = process.env.KRAPHOOT_PICTURE_PATH || path.join(root, 'public', 'pictures');
fs.mkdirSync(pictureFolder, { recursive: true });

module.exports = {publicPath, privatePath, adminPath, uploadFolder, pictureFolder};
