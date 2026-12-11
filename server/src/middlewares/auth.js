// Authentification JWT + contrôle du rôle ADMIN
const jwt = require('jsonwebtoken');
const prisma = require('../prisma');
const { jwtSecret } = require('../config');
const { HttpError, asyncHandler } = require('../utils/http');
const { stampMatches } = require('../utils/session');

// Exige un jeton valide. Recharge l'utilisateur en base : un compte supprimé perd l'accès immédiatement.
const authRequired = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'auth_required');

  let payload;
  try {
    payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw new HttpError(401, 'session_expired');
  }

  const user = await prisma.user.findUnique({
    where: { id: Number(payload.sub) },
    select: { id: true, phone: true, firstName: true, lastName: true, role: true, createdAt: true, password: true },
  });
  if (!user) throw new HttpError(401, 'account_not_found');
  // Jeton émis avant le dernier changement de mot de passe : session révoquée
  if (!stampMatches(payload.sv, user.password)) throw new HttpError(401, 'session_expired');

  const { password: _password, ...safeUser } = user; // le hash ne circule jamais dans la suite de la requête
  req.user = safeUser;
  next();
});

// À placer APRÈS authRequired
const isAdmin = (req, _res, next) => {
  if (req.user?.role !== 'ADMIN') return next(new HttpError(403, 'admin_only'));
  next();
};

module.exports = { authRequired, isAdmin };
