// Gestion centralisée des erreurs : réponses JSON uniformes { code, message, params?, errors? }
const multer = require('multer');
const { HttpError } = require('../utils/http');
const { removeReceivedFiles } = require('../utils/files');
const { msg } = require('../messages');
const { isProd } = require('../config');

const notFound = (req, _res, next) => next(new HttpError(404, 'route_not_found', { method: req.method, url: req.originalUrl }));

const send = (res, status, code, params, extra) => res.status(status).json({ code, message: msg(code, params), ...(params && { params }), ...extra });

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, _next) => {
  if (req.file || req.files) removeReceivedFiles(req);

  if (err instanceof HttpError) return send(res, err.status, err.code, err.params, err.details && { errors: err.details });
  if (err instanceof multer.MulterError) return send(res, 400, err.code === 'LIMIT_FILE_SIZE' ? 'image_too_large' : 'upload_error');
  if (err.type === 'entity.parse.failed') return send(res, 400, 'invalid_json');
  if (err.code === 'P2002') return send(res, 409, 'duplicate');
  if (err.code === 'P2025') return send(res, 404, 'not_found');

  console.error(err);
  res.status(500).json({ code: 'server_error', message: msg('server_error'), ...(!isProd && { detail: err.message }) });
};

module.exports = { notFound, errorHandler };
