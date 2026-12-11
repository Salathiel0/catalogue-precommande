// Notifications de l'utilisateur connecté (client ou admin)
const prisma = require('../prisma');
const { HttpError, asyncHandler } = require('../utils/http');
const { view } = require('../utils/notify');
const sse = require('../utils/sse');

// GET /api/notifications?limit= → { items, unreadCount }
const list = asyncHandler(async (req, res) => {
  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' }, take: req.query.limit }),
    prisma.notification.count({ where: { userId: req.user.id, read: false } }),
  ]);
  res.json({ items: items.map(view), unreadCount });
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

// GET /api/notifications/stream — flux temps réel (SSE)
const stream = (req, res) => sse.stream(req, res);

module.exports = { list, markRead, markAllRead, stream };
