// Reçu public d'une commande : GET /api/r/:token (lien secret partagé dans le message WhatsApp)
const prisma = require('../prisma');
const config = require('../config');
const { asyncHandler, HttpError } = require('../utils/http');
const { renderReceipt } = require('../utils/receipt');

const show = asyncHandler(async (req, res) => {
  const token = String(req.params.token || '');
  const order = /^[a-f0-9]{16,64}$/.test(token)
    ? await prisma.order.findUnique({
        where: { token },
        include: {
          user: { select: { firstName: true, lastName: true } }, // jamais le téléphone sur une page publique
          items: { include: { article: { select: { id: true, name: true, image: true } } } },
        },
      })
    : null;
  if (!order) throw new HttpError(404, 'receipt_not_found');

  const shop = await prisma.shopInfo.findUnique({ where: { id: 1 } });
  const baseUrl = config.publicUrl || `${req.protocol}://${req.get('host')}`;

  res.set('Content-Type', 'text/html; charset=utf-8').set('Cache-Control', 'private, max-age=60').send(renderReceipt({ order, shop, baseUrl }));
});

module.exports = { show };
