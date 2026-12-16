// Upload d'images avec Multer (stockage local dans /uploads)
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const { uploadDir } = require('../config');
const { HttpError } = require('../utils/http');

fs.mkdirSync(uploadDir, { recursive: true });

// L'extension est déduite du type MIME (jamais du nom fourni par le client)
const EXT_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + EXT_BY_MIME[file.mimetype]),
  }),
  fileFilter: (_req, file, cb) =>
    EXT_BY_MIME[file.mimetype]
      ? cb(null, true)
      : cb(new HttpError(400, 'image_format')),
  limits: { fileSize: 5 * 1024 * 1024, files: 2 }, // 5 Mo max par image
});

module.exports = {
  uploadArticleImage: upload.single('image'),
  uploadOrderImage: upload.single('image'), // bon de commande en image (créé par le navigateur du client)
  uploadShopImages: upload.fields([
    { name: 'logo', maxCount: 1 },
    { name: 'banner', maxCount: 1 },
  ]),
};
