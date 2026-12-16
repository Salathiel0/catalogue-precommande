// Authentification JWT + contrôle du rôle ADMIN
const jwt = require('jsonwebtoken');
const prisma = require('../prisma');
const { jwtSecret } = require('../config');
const { HttpError, asyncHandler } = require('../utils/http');
const { stampMatches, safeEqual } = require('../utils/session');

// Exige un jeton valide ET la session active du compte. Recharge l'utilisateur en base :
// un compte supprimé, une déconnexion ou une connexion sur un autre appareil coupent l'accès immédiatement.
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
    select: { id: true, phone: true, firstName: true, lastName: true, role: true, createdAt: true, password: true, sessionId: true },
  });
  if (!user) throw new HttpError(401, 'account_not_found');
  // Jeton émis avant le dernier changement de mot de passe : session révoquée
  if (!stampMatches(payload.sv, user.password)) throw new HttpError(401, 'session_expired');
  // Une seule session par compte : connecté ailleurs depuis (ou déconnecté)
  if (!safeEqual(payload.sid, user.sessionId)) throw new HttpError(401, payload.sid && user.sessionId ? 'session_replaced' : 'session_expired');

  const { password: _password, sessionId, ...safeUser } = user; // le hash ne circule jamais dans la suite de la requête
  req.user = safeUser;
  req.sessionId = sessionId;
  next();
});

// À placer APRÈS authRequired
const isAdmin = (req, _res, next) => {
  if (req.user?.role !== 'ADMIN') return next(new HttpError(403, 'admin_only'));
  next();
};

module.exports = { authRequired, isAdmin };
