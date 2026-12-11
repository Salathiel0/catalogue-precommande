// Inscription (clients uniquement), connexion, profil et changement de mot de passe
const bcrypt = require('bcryptjs');
const prisma = require('../prisma');
const { HttpError, asyncHandler } = require('../utils/http');
const { phoneCandidates } = require('../utils/phone');
const { signToken } = require('../utils/session');

const publicUser = (u) => ({ id: u.id, phone: u.phone, firstName: u.firstName || '', lastName: u.lastName || '', role: u.role, createdAt: u.createdAt });

// Hash factice : quand le numéro est inconnu, on fait quand même une vérification bcrypt,
// pour que le temps de réponse ne révèle pas si le numéro a un compte.
const DUMMY_HASH = bcrypt.hashSync('compte-inexistant', 10);

// POST /api/auth/register — crée un compte CLIENT.
// Le rôle n'est jamais lu depuis la requête : les comptes ADMIN sont créés uniquement dans le code (seed).
const register = asyncHandler(async (req, res) => {
  const { phone, password, firstName, lastName } = req.body;

  if (await prisma.user.findUnique({ where: { phone } })) throw new HttpError(409, 'phone_taken');

  const user = await prisma.user.create({
    data: { phone, firstName, lastName, password: await bcrypt.hash(password, 10), role: 'CLIENT' },
  });
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

// POST /api/auth/login
// Même réponse que le numéro soit inconnu ou le mot de passe faux : on ne révèle pas quels numéros ont un compte.
const login = asyncHandler(async (req, res) => {
  const { phone, password } = req.body;

  const user = await prisma.user.findFirst({ where: { phone: { in: phoneCandidates(phone) } } });
  const ok = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, 'login_failed');

  res.json({ token: signToken(user), user: publicUser(user) });
});

// GET /api/auth/me
const me = (req, res) => res.json({ user: publicUser(req.user) }); // champs publics uniquement, jamais le mot de passe

// PATCH /api/auth/password
// Le nouveau mot de passe invalide toutes les sessions ouvertes ailleurs ; cet appareil reçoit un nouveau jeton.
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!(await bcrypt.compare(currentPassword, user.password))) throw new HttpError(401, 'current_password_wrong');

  const updated = await prisma.user.update({ where: { id: user.id }, data: { password: await bcrypt.hash(newPassword, 10) } });
  res.json({ message: 'Mot de passe modifié avec succès.', token: signToken(updated) });
});

module.exports = { register, login, me, changePassword };
