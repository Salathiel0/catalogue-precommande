// Validation d'une partie de la requête (body, query ou params) avec un schéma zod.
// Les messages des schémas sont des CODES (voir messages.js) : l'interface les traduit.
const { HttpError } = require('../utils/http');
const { removeReceivedFiles } = require('../utils/files');
const { msg, isCode } = require('../messages');

const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    removeReceivedFiles(req); // pas de fichier orphelin si le formulaire est invalide
    const errors = result.error.issues.map((i) => {
      const code = isCode(i.message) ? i.message : 'validation';
      return { field: i.path.join('.'), code, message: msg(code) };
    });
    return next(new HttpError(400, errors[0]?.code || 'validation', undefined, errors));
  }
  req[source] = result.data;
  next();
};

module.exports = { validate };
