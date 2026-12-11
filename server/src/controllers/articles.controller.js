// CRUD des articles (lecture publique, écriture réservée à l'admin)
const prisma = require('../prisma');
const { HttpError, asyncHandler, paginate, pageResult } = require('../utils/http');
const { removeUpload, publicPathOf } = require('../utils/files');

const ORDER_BY = {
  recent: { createdAt: 'desc' },
  price_asc: { price: 'asc' },
  price_desc: { price: 'desc' },
  name_asc: { name: 'asc' },
  name_desc: { name: 'desc' },
};
const withCategory = { category: { select: { id: true, name: true } } };

// Vérifie qu'une catégorie existe avant de l'associer à un article
async function checkCategory(categoryId) {
  if (categoryId === null || categoryId === undefined) return;
  if (!(await prisma.category.findUnique({ where: { id: categoryId } }))) throw new HttpError(400, 'category_not_found');
}

// GET /api/articles?search=&state=&categoryId=&sort=&exclude=&page=&limit=
const list = asyncHandler(async (req, res) => {
  const q = req.query;
  const where = {
    ...(q.search && { name: { contains: q.search } }),
    ...(q.state && { state: q.state }),
    ...(q.categoryId && { categoryId: q.categoryId }),
    ...(q.exclude && { id: { not: q.exclude } }),
  };
  const [items, total] = await Promise.all([
    prisma.article.findMany({ where, orderBy: ORDER_BY[q.sort], include: withCategory, ...paginate(q) }),
    prisma.article.count({ where }),
  ]);
  res.json(pageResult(items, total, q));
});

// GET /api/articles/:id
const getOne = asyncHandler(async (req, res) => {
  const article = await prisma.article.findUnique({ where: { id: req.params.id }, include: withCategory });
  if (!article) throw new HttpError(404, 'article_not_found');
  res.json(article);
});

// POST /api/articles (multipart : champ "image" obligatoire)
const create = asyncHandler(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'photo_required');
  const data = req.body;
  await checkCategory(data.categoryId);
  const article = await prisma.article.create({ data: { ...data, image: publicPathOf(req.file) }, include: withCategory });
  res.status(201).json(article);
});

// PUT /api/articles/:id (l'image est optionnelle : sans fichier, l'ancienne est conservée)
const update = asyncHandler(async (req, res) => {
  const existing = await prisma.article.findUnique({ where: { id: req.params.id } });
  if (!existing) throw new HttpError(404, 'article_not_found');
  const data = { ...req.body };
  await checkCategory(data.categoryId);
  if (req.file) data.image = publicPathOf(req.file);

  const article = await prisma.article.update({ where: { id: existing.id }, data, include: withCategory });
  if (req.file) removeUpload(existing.image);
  res.json(article);
});

// DELETE /api/articles/:id
const remove = asyncHandler(async (req, res) => {
  const existing = await prisma.article.findUnique({
    where: { id: req.params.id },
    include: { _count: { select: { orderItems: true } } },
  });
  if (!existing) throw new HttpError(404, 'article_not_found');

  // On protège l'historique des commandes : un article déjà commandé ne peut pas être supprimé
  if (existing._count.orderItems > 0) throw new HttpError(409, 'article_in_orders');

  await prisma.article.delete({ where: { id: existing.id } });
  removeUpload(existing.image);
  res.json({ message: 'Article supprimé.' });
});

module.exports = { list, getOne, create, update, remove };
