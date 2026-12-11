// Jetons de connexion (JWT) liés au mot de passe.
// Chaque jeton contient une « empreinte » du mot de passe actuel (sv). Quand le mot de passe change,
// l'empreinte change aussi : tous les jetons émis avant deviennent invalides (les autres appareils sont déconnectés).
// L'empreinte est un HMAC du hash bcrypt : elle ne révèle rien du mot de passe ni de son hash.
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { jwtSecret, jwtExpiresIn } = require('../config');

const sessionStamp = (passwordHash) => crypto.createHmac('sha256', jwtSecret).update(String(passwordHash)).digest('base64url').slice(0, 16);

const signToken = (user) =>
  jwt.sign({ role: user.role, sv: sessionStamp(user.password) }, jwtSecret, { subject: String(user.id), expiresIn: jwtExpiresIn, algorithm: 'HS256' });

// Comparaison à temps constant
const stampMatches = (stamp, passwordHash) => {
  const expected = Buffer.from(sessionStamp(passwordHash));
  const given = Buffer.from(String(stamp || ''));
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
};

module.exports = { signToken, stampMatches };
