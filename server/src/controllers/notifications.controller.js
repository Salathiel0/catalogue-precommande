// Notifications de l'utilisateur connecté (client ou admin) + abonnement de l'appareil aux notifications système
const prisma = require('../prisma');
const { HttpError, asyncHandler } = require('../utils/http');
const { view, notifyUser } = require('../utils/notify');
const sse = require('../utils/sse');
const webPush = require('../utils/webPush');

// GET /api/notifications?limit=&before=&unread= → { items, unreadCount, hasMore }
// before : id de la dernière notification déjà affichée (pages suivantes) ; unread=true : non lues seulement
const list = asyncHandler(async (req, res) => {
  const { limit, before, unread } = req.query;
  const where = { userId: req.user.id, ...(unread ? { read: false } : {}), ...(before ? { id: { lt: before } } : {}) };
  const [rows, unreadCount] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { id: 'desc' }, take: limit + 1 }),
    prisma.notification.count({ where: { userId: req.user.id, read: false } }),
  ]);
  res.json({ items: rows.slice(0, limit).map(view), unreadCount, hasMore: rows.length > limit });
});

// PATCH /api/notifications/:id/read
const markRead = asyncHandler(async (req, res) => {
  const { count } = await prisma.notification.updateMany({ where: { id: req.params.id, userId: req.user.id }, data: { read: true } });
  if (count === 0) throw new HttpError(404, 'notification_not_found');
  res.json({ ok: true });
});

// PATCH /api/notifications/read-all
const markAllRead = asyncHandler(async (req, res) => {
  const { count } = await prisma.notification.updateMany({ where: { userId: req.user.id, read: false }, data: { read: true } });
  res.json({ updated: count });
});

// DELETE /api/notifications/:id
const remove = asyncHandler(async (req, res) => {
  const { count } = await prisma.notification.deleteMany({ where: { id: req.params.id, userId: req.user.id } });
  if (count === 0) throw new HttpError(404, 'notification_not_found');
  res.json({ ok: true });
});

// DELETE /api/notifications/read — vide les notifications déjà lues
const clearRead = asyncHandler(async (req, res) => {
  const { count } = await prisma.notification.deleteMany({ where: { userId: req.user.id, read: true } });
  res.json({ deleted: count });
});

// GET /api/notifications/stream — flux temps réel (SSE)
const stream = (req, res) => sse.stream(req, res);

// GET /api/notifications/push/key — clé publique pour abonner l'appareil
const pushKey = asyncHandler(async (req, res) => {
  res.json({ publicKey: await webPush.publicKey() });
});

// POST /api/notifications/push/subscribe — { endpoint, keys: { p256dh, auth } }
// Un appareil = un abonnement, rattaché à la session en cours (un autre compte connecté ensuite le reprend)
const subscribe = asyncHandler(async (req, res) => {
  const { endpoint, keys } = req.body;
  const data = { userId: req.user.id, sessionId: req.sessionId || null, p256dh: keys.p256dh, auth: keys.auth, userAgent: (req.get('user-agent') || '').slice(0, 200) };
  await prisma.pushSubscription.upsert({ where: { endpoint }, create: { endpoint, ...data }, update: data });
  res.status(201).json({ ok: true });
});

// POST /api/notifications/push/unsubscribe — { endpoint }
const unsubscribe = asyncHandler(async (req, res) => {
  await prisma.pushSubscription.deleteMany({ where: { endpoint: req.body.endpoint, userId: req.user.id } });
  res.json({ ok: true });
});

// POST /api/notifications/push/test — envoie une notification d'essai à ce compte
const test = asyncHandler(async (req, res) => {
  const n = await notifyUser(req.user.id, 'TEST', { url: req.user.role === 'ADMIN' ? '/admin/notifications' : '/notifications' });
  res.json({ ok: !!n });
});

module.exports = { list, markRead, markAllRead, remove, clearRead, stream, pushKey, subscribe, unsubscribe, test };
