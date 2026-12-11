// Liste et détail des clients (admin)
const prisma = require('../prisma');
const { HttpError, asyncHandler, paginate, pageResult } = require('../utils/http');
const { digitsOf, looksLikePhone } = require('../utils/phone');
const { REVENUE_STATUSES } = require('../constants');

// GET /api/clients?search=&page=&limit= — recherche par numéro OU par nom
const list = asyncHandler(async (req, res) => {
  const q = req.query;
  const searchFilter = q.search
    ? looksLikePhone(q.search)
      ? { phone: { contains: digitsOf(q.search) } }
      : { OR: [{ firstName: { contains: q.search } }, { lastName: { contains: q.search } }] }
    : {};
  const where = { role: 'CLIENT', ...searchFilter };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: { id: true, phone: true, firstName: true, lastName: true, createdAt: true, _count: { select: { orders: true } } },
      orderBy: { createdAt: 'desc' },
      ...paginate(q),
    }),
    prisma.user.count({ where }),
  ]);

  // Total dépensé = commandes confirmées / prêtes / récupérées
  const spent = await prisma.order.groupBy({
    by: ['userId'],
    where: { userId: { in: users.map((u) => u.id) }, status: { in: REVENUE_STATUSES } },
    _sum: { total: true },
  });
  const spentByUser = new Map(spent.map((s) => [s.userId, s._sum.total || 0]));

  const items = users.map((u) => ({
    id: u.id,
    phone: u.phone,
    firstName: u.firstName,
    lastName: u.lastName,
    createdAt: u.createdAt,
    ordersCount: u._count.orders,
    totalSpent: spentByUser.get(u.id) || 0,
  }));
  res.json(pageResult(items, total, q));
});

// GET /api/clients/:id — fiche client avec toutes ses commandes
const getOne = asyncHandler(async (req, res) => {
  const user = await prisma.user.findFirst({
    where: { id: req.params.id, role: 'CLIENT' },
    select: {
      id: true,
      phone: true,
      firstName: true,
      lastName: true,
      createdAt: true,
      orders: {
        orderBy: { createdAt: 'desc' },
        include: { items: { include: { article: { select: { id: true, name: true, image: true } } } } },
      },
    },
  });
  if (!user) throw new HttpError(404, 'client_not_found');

  const totalSpent = user.orders.filter((o) => REVENUE_STATUSES.includes(o.status)).reduce((s, o) => s + o.total, 0);
  const { orders } = user;
  res.json({ ...user, orders, ordersCount: orders.length, totalSpent });
});

module.exports = { list, getOne };
