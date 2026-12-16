// Inscription (clients uniquement), connexion, déconnexion, profil et changement de mot de passe.
// Une seule session par compte : se connecter sur un nouvel appareil déconnecte l'appareil précédent.
const bcrypt = require('bcryptjs');
const prisma = require('../prisma');
const { HttpError, asyncHandler } = require('../utils/http');
const { phoneCandidates } = require('../utils/phone');
const { signToken, startSession, endSession } = require('../utils/session');
const { endOtherSessions } = require('../utils/sse');
const { notifyAdmins } = require('../utils/notify');
const { clientLabel } = require('../utils/whatsapp');

const publicUser = (u) => ({ id: u.id, phone: u.phone, firstName: u.firstName || '', lastName: u.lastName || '', role: u.role, createdAt: u.createdAt });

// Hash factice : quand le numéro est inconnu, on fait quand même une vérification bcrypt,
// pour que le temps de réponse ne révèle pas si le numéro a un compte.
const DUMMY_HASH = bcrypt.hashSync('compte-inexistant', 10);

// Ouvre la session de cet appareil et ferme celle des autres (y compris leur flux temps réel).
// keepDevice : changement de mot de passe sur CET appareil, qui garde ses notifications système.
async function openSession(userId, { keepDevice = false } = {}) {
  const previous = keepDevice ? (await prisma.user.findUnique({ where: { id: userId }, select: { sessionId: true } }))?.sessionId : null;
  const user = await startSession(userId);
  endOtherSessions(user.id, user.sessionId);
  // Les autres appareils ne reçoivent plus de notifications système ; celui-ci se réabonne après la connexion
  if (previous) await prisma.pushSubscription.updateMany({ where: { userId, sessionId: previous }, data: { sessionId: user.sessionId } });
  await prisma.pushSubscription.deleteMany({ where: { userId, NOT: { sessionId: user.sessionId } } });
  return { token: signToken(user), user: publicUser(user) };
}

// POST /api/auth/register — crée un compte CLIENT.
// Le rôle n'est jamais lu depuis la requête : les comptes ADMIN sont créés uniquement dans le code (seed).
const register = asyncHandler(async (req, res) => {
  const { phone, password, firstName, lastName } = req.body;

  if (await prisma.user.findUnique({ where: { phone } })) throw new HttpError(409, 'phone_taken');

  const created = await prisma.user.create({
    data: { phone, firstName, lastName, password: await bcrypt.hash(password, 10), role: 'CLIENT' },
  });
  res.status(201).json(await openSession(created.id));
  notifyAdmins('CLIENT_REGISTERED', { clientName: clientLabel(created) });
});

// POST /api/auth/login
// Même réponse que le numéro soit inconnu ou le mot de passe faux : on ne révèle pas quels numéros ont un compte.
const login = asyncHandler(async (req, res) => {
  const { phone, password } = req.body;

  const user = await prisma.user.findFirst({ where: { phone: { in: phoneCandidates(phone) } } });
  const ok = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, 'login_failed');

  res.json(await openSession(user.id));
});

// POST /api/auth/logout — ferme la session : le jeton de cet appareil ne fonctionne plus
const logout = asyncHandler(async (req, res) => {
  await endSession(req.user.id);
  await prisma.pushSubscription.deleteMany({ where: { userId: req.user.id } }); // plus aucune notification sur cet appareil
  endOtherSessions(req.user.id, null, 'logged_out');
  res.json({ ok: true });
});

// GET /api/auth/me
const me = (req, res) => res.json({ user: publicUser(req.user) }); // champs publics uniquement, jamais le mot de passe

// PATCH /api/auth/password
// Le nouveau mot de passe invalide toutes les sessions ouvertes ailleurs ; cet appareil reçoit un nouveau jeton.
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!(await bcrypt.compare(currentPassword, user.password))) throw new HttpError(401, 'current_password_wrong');

  await prisma.user.update({ where: { id: user.id }, data: { password: await bcrypt.hash(newPassword, 10) } });
  const { token } = await openSession(user.id, { keepDevice: true });
  res.json({ message: 'Mot de passe modifié avec succès.', token });
});

module.exports = { register, login, logout, me, changePassword };
