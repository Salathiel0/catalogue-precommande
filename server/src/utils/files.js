// Gestion des fichiers uploadés (suppression sécurisée)
const fs = require('fs');
const path = require('path');
const { uploadDir } = require('../config');

// Supprime un fichier à partir de son chemin public (/uploads/xxx.jpg). Ne lève jamais d'erreur.
function removeUpload(publicPath) {
  if (!publicPath || !publicPath.startsWith('/uploads/')) return;
  const file = path.join(uploadDir, path.basename(publicPath)); // basename : évite les "../"
  fs.promises.unlink(file).catch(() => {});
}

// Supprime les fichiers reçus par multer (utile quand la validation échoue)
function removeReceivedFiles(req) {
  const files = [];
  if (req.file) files.push(req.file);
  if (req.files) files.push(...(Array.isArray(req.files) ? req.files : Object.values(req.files).flat()));
  files.forEach((f) => fs.promises.unlink(f.path).catch(() => {}));
}

const publicPathOf = (file) => (file ? `/uploads/${file.filename}` : undefined);

module.exports = { removeUpload, removeReceivedFiles, publicPathOf };
