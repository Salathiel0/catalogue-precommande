// Catégories d'articles (lecture publique, gestion réservée à l'admin)
const prisma = require('../prisma');
const { HttpError, asyncHandler } = require('../utils/http');

const view = (c) => ({ id: c.id, name: c.name, articleCount: c._count?.articles ?? 0 });
const withCount = { _count: { select: { articles: true } } };

// GET /api/categories
const list = asyncHandler(async (_req, res) => {
  const categories = await prisma.category.findMany({ orderBy: { name: 'asc' }, include: withCount });
  res.json(categories.map(view));
});

// POST /api/categories
const create = asyncHandler(async (req, res) => {
  const { name } = req.body;
  if (await prisma.category.findUnique({ where: { name } })) throw new HttpError(409, 'category_name_taken');
  const category = await prisma.category.create({ data: { name }, include: withCount });
  res.status(201).json(view(category));
});

// PUT /api/categories/:id
const update = asyncHandler(async (req, res) => {
  const { name } = req.body;
  const existing = await prisma.category.findUnique({ where: { id: req.params.id } });
  if (!existing) throw new HttpError(404, 'category_not_found');
  const same = await prisma.category.findUnique({ where: { name } });
  if (same && same.id !== existing.id) throw new HttpError(409, 'category_name_taken');
  const category = await prisma.category.update({ where: { id: existing.id }, data: { name }, include: withCount });
  res.json(view(category));
});

// DELETE /api/categories/:id — les articles de la catégorie restent, simplement « sans catégorie »
const remove = asyncHandler(async (req, res) => {
  const existing = await prisma.category.findUnique({ where: { id: req.params.id } });
  if (!existing) throw new HttpError(404, 'category_not_found');
  await prisma.category.delete({ where: { id: existing.id } });
  res.json({ message: 'Catégorie supprimée.' });
});

module.exports = { list, create, update, remove };
