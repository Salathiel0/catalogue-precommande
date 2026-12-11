// Utilitaires HTTP : erreurs métier (avec code traduisible), wrapper async, pagination
const { msg } = require('../messages');

class HttpError extends Error {
  // code : clé de messages.js ; params : valeurs à insérer dans le message ; details : erreurs par champ
  constructor(status, code, params, details) {
    super(msg(code, params));
    this.status = status;
    this.code = code;
    this.params = params;
    this.details = details;
  }
}

// Permet d'écrire des contrôleurs async sans try/catch
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Calcule skip/take et construit la réponse paginée
const paginate = ({ page, limit }) => ({ skip: (page - 1) * limit, take: limit });
const pageResult = (items, total, { page, limit }) => ({
  items,
  total,
  page,
  limit,
  pages: Math.max(1, Math.ceil(total / limit)),
});

module.exports = { HttpError, asyncHandler, paginate, pageResult };
