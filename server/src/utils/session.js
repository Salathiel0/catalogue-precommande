// Jetons de connexion (JWT) : UNE SEULE session active par compte.
//
// - sid : identifiant de la session active, enregistré sur le compte (User.sessionId). Chaque connexion en crée
//   un nouveau : le jeton de l'appareil précédent ne correspond plus et il est déconnecté (« session_replaced »).
//   La déconnexion l'efface : le jeton ne sert plus à rien, même s'il a été copié.
// - sv : empreinte du mot de passe actuel. Quand le mot de passe change, tous les anciens jetons deviennent invalides.
//   C'est un HMAC du hash bcrypt : elle ne révèle rien du mot de passe ni de son hash.
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const prisma = require('../prisma');
const { jwtSecret, jwtExpiresIn } = require('../config');

const sessionStamp = (passwordHash) => crypto.createHmac('sha256', jwtSecret).update(String(passwordHash)).digest('base64url').slice(0, 16);

const signToken = (user) =>
  jwt.sign({ role: user.role, sv: sessionStamp(user.password), sid: user.sessionId }, jwtSecret, {
    subject: String(user.id),
    expiresIn: jwtExpiresIn,
    algorithm: 'HS256',
  });

// Ouvre une nouvelle session pour ce compte (remplace la précédente) et renvoie le compte à jour
const startSession = (userId) =>
  prisma.user.update({ where: { id: userId }, data: { sessionId: crypto.randomBytes(18).toString('base64url') } });

// Ferme la session active (déconnexion)
const endSession = (userId) => prisma.user.update({ where: { id: userId }, data: { sessionId: null } });

// Comparaison à temps constant
const safeEqual = (a, b) => {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
};

const stampMatches = (stamp, passwordHash) => safeEqual(stamp, sessionStamp(passwordHash));

module.exports = { signToken, startSession, endSession, stampMatches, safeEqual };
