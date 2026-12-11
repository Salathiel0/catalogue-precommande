// Statistiques du tableau de bord admin
const prisma = require('../prisma');
const { asyncHandler } = require('../utils/http');
const { REVENUE_STATUSES } = require('../constants');

const DAYS = 14;
const isoDay = (d) => d.toISOString().slice(0, 10);

// GET /api/stats
const get = asyncHandler(async (_req, res) => {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - (DAYS - 1));

  const [articlesCount, outOfStock, clientsCount, ordersCount, pendingOrders, revenue, recentOrders, topRaw, stock, pickedUp] = await Promise.all([
    prisma.article.count(),
    prisma.article.count({ where: { stock: 0 } }),
    prisma.user.count({ where: { role: 'CLIENT' } }),
    prisma.order.count(),
    prisma.order.count({ where: { status: 'EN_ATTENTE' } }),
    prisma.order.aggregate({ where: { status: { in: REVENUE_STATUSES } }, _sum: { total: true } }),
    prisma.order.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.orderItem.groupBy({
      by: ['articleId'],
      where: { order: { status: { not: 'ANNULEE' } } },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: 'desc' } },
      take: 5,
    }),
    prisma.article.findMany({ select: { price: true, stock: true } }),
    prisma.order.aggregate({ where: { status: 'RECUPEREE' }, _sum: { total: true }, _count: { _all: true } }),
  ]);

  // Commandes par jour : on remplit aussi les jours sans commande (courbe continue)
  const perDay = new Map();
  for (let i = 0; i < DAYS; i++) {
    const d = new Date(since);
    d.setUTCDate(since.getUTCDate() + i);
    perDay.set(isoDay(d), 0);
  }
  recentOrders.forEach((o) => perDay.set(isoDay(o.createdAt), (perDay.get(isoDay(o.createdAt)) || 0) + 1));

  const articles = await prisma.article.findMany({
    where: { id: { in: topRaw.map((t) => t.articleId) } },
    select: { id: true, name: true },
  });
  const nameById = new Map(articles.map((a) => [a.id, a.name]));

  res.json({
    articlesCount,
    outOfStock,
    clientsCount,
    ordersCount,
    pendingOrders,
    revenue: revenue._sum.total || 0,
    // Total de tous les articles ajoutés sur le site : nombre d'articles, unités en stock et valeur du stock
    stockUnits: stock.reduce((s, a) => s + a.stock, 0),
    stockValue: stock.reduce((s, a) => s + a.price * a.stock, 0),
    // Total de toutes les commandes récupérées : nombre et montant
    pickedUpCount: pickedUp._count._all || 0,
    pickedUpTotal: pickedUp._sum.total || 0,
    ordersPerDay: [...perDay].map(([date, count]) => ({ date, count })),
    topArticles: topRaw.map((t) => ({ articleId: t.articleId, name: nameById.get(t.articleId) || 'Article', quantity: t._sum.quantity || 0 })),
  });
});

module.exports = { get };
