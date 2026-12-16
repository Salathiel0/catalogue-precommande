// Commandes : création (client), annulation (client), consultation, changement de statut (admin)
const crypto = require('crypto');
const path = require('path');
const prisma = require('../prisma');
const config = require('../config');
const { HttpError, asyncHandler, paginate, pageResult } = require('../utils/http');
const { round2 } = require('../constants');
const { digitsOf, looksLikePhone } = require('../utils/phone');
const { buildOrderMessage, buildWhatsappUrl, clientLabel, pickupLabel, fmt, receiptUrl } = require('../utils/whatsapp');
const { sendOrder } = require('../utils/whatsappApi');
const { publicPathOf, removeReceivedFiles } = require('../utils/files');
const { notifyAdmins, notifyUser } = require('../utils/notify');

const CLIENT_CANCELLABLE = ['EN_ATTENTE', 'CONFIRMEE']; // un client ne peut plus annuler une fois la commande prête ou récupérée
const MAX_PENDING_PER_CLIENT = 5; // commandes « en attente » simultanées par client (chacune réserve du stock)
const PICKUP_MIN_LEAD_MINUTES = 30;
const PICKUP_MAX_DAYS = 60;

const orderInclude = {
  user: { select: { id: true, phone: true, firstName: true, lastName: true } },
  items: { include: { article: { select: { id: true, name: true, image: true } } } },
};

const stockError = (a) => new HttpError(409, a.stock === 0 ? 'stock_empty' : 'stock_insufficient', { name: a.name, stock: a.stock });

// Date et heure de retrait : obligatoires, dans le futur, dans les heures de retrait de la boutique.
// L'heure choisie est l'heure LOCALE de la boutique ; on la stocke telle quelle (en « UTC » sans conversion),
// ainsi tout le monde voit exactement ce que le client a choisi.
function parsePickup(date, time, shop) {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const pickupAt = new Date(Date.UTC(y, m - 1, d, hh, mm));
  if (pickupAt.getUTCFullYear() !== y || pickupAt.getUTCMonth() !== m - 1 || pickupAt.getUTCDate() !== d) throw new HttpError(400, 'pickup_required'); // ex. 31 février

  const open = shop?.openTime || '08:00';
  const close = shop?.closeTime || '19:00';
  if (time < open || time > close) throw new HttpError(400, 'pickup_outside_hours', { open, close });

  const nowLocal = Date.now() + config.shopUtcOffsetMinutes * 60000;
  if (pickupAt.getTime() < nowLocal + PICKUP_MIN_LEAD_MINUTES * 60000) throw new HttpError(400, 'pickup_past');
  if (pickupAt.getTime() > nowLocal + PICKUP_MAX_DAYS * 86400000) throw new HttpError(400, 'pickup_too_far');
  return pickupAt;
}

// Adresse publique du site, pour les liens des photos dans le message WhatsApp
const baseUrlOf = (req) => config.publicUrl || (req.get('origin') || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');

// POST /api/orders — le serveur recalcule TOUT depuis la base (prix, total) : on ne fait pas confiance au client
const create = asyncHandler(async (req, res) => {
  const shop = await prisma.shopInfo.findUnique({ where: { id: 1 } });
  const pickupAt = parsePickup(req.body.pickupDate, req.body.pickupTime, shop);

  // Fusionne les lignes en double (même article envoyé deux fois)
  const wanted = new Map();
  for (const { articleId, quantity } of req.body.items) {
    wanted.set(articleId, (wanted.get(articleId) || 0) + quantity);
  }

  // Tout ou rien : si un article manque de stock, rien n'est enregistré ni décrémenté
  const emptied = []; // articles épuisés par cette commande (l'admin est prévenu)
  const order = await prisma.$transaction(async (tx) => {
    emptied.length = 0;
    // Vérifié dans la transaction : deux commandes envoyées en même temps ne contournent pas la limite
    const pending = await tx.order.count({ where: { userId: req.user.id, status: 'EN_ATTENTE' } });
    if (pending >= MAX_PENDING_PER_CLIENT) throw new HttpError(429, 'too_many_pending', { max: MAX_PENDING_PER_CLIENT });

    const articles = await tx.article.findMany({ where: { id: { in: [...wanted.keys()] } } });
    if (articles.length !== wanted.size) throw new HttpError(404, 'article_gone');

    let total = 0;
    const items = [];
    for (const article of articles) {
      const quantity = wanted.get(article.id);
      if (article.stock < quantity) throw stockError(article);

      // Décrémentation conditionnelle : protège contre deux commandes simultanées
      const { count } = await tx.article.updateMany({
        where: { id: article.id, stock: { gte: quantity } },
        data: { stock: { decrement: quantity } },
      });
      if (count === 0) throw stockError({ ...article, stock: 0 });
      if (article.stock === quantity) emptied.push(article.name);

      items.push({ articleId: article.id, quantity, unitPrice: article.price });
      total += article.price * quantity;
    }

    return tx.order.create({
      data: { userId: req.user.id, total: round2(total), pickupAt, note: req.body.note, token: crypto.randomBytes(12).toString('hex'), items: { create: items } },
      include: orderInclude,
    });
  });

  // L'admin est prévenu tout de suite (cloche + temps réel)
  await notifyAdmins('ORDER_CREATED', { orderId: order.id, clientName: clientLabel(order.user), total: order.total, pickupAt: order.pickupAt });
  if (emptied.length) await notifyAdmins('STOCK_OUT', { orderId: order.id, names: emptied });

  // Message WhatsApp (en français) : détail de chaque article, retrait, total, lien du reçu avec photos, attente de confirmation
  const message = buildOrderMessage(order, req.user, { baseUrl: baseUrlOf(req), shop });
  res.status(201).json({
    order,
    whatsappMessage: message,
    whatsappUrl: buildWhatsappUrl(shop?.whatsapp, message), // null si le numéro de la boutique n'est pas renseigné
    whatsappApi: config.whatsapp.enabled, // true : la commande partira automatiquement par l'API WhatsApp
    receiptUrl: receiptUrl(order, baseUrlOf(req)), // bon de commande public (avec les photos)
  });
});

// POST /api/orders/:id/image — bon de commande en image (photos, noms, prix, retrait, total), dessiné par le navigateur
// du client juste après la commande. Si l'API WhatsApp Business est configurée, il est aussitôt envoyé à la boutique.
// Réponse : { image, whatsapp: 'sent' | 'failed' | 'off' }
const attachImage = asyncHandler(async (req, res) => {
  const order = await prisma.order.findUnique({ where: { id: req.params.id }, include: orderInclude });
  if (!order || order.userId !== req.user.id) throw new HttpError(404, 'order_not_found');
  if (!req.file) throw new HttpError(400, 'image_required');

  // La première image est gardée (un deuxième envoi, ex. page rechargée, ne remplace rien)
  let image = order.image;
  if (image) removeReceivedFiles(req);
  else {
    image = publicPathOf(req.file);
    await prisma.order.update({ where: { id: order.id }, data: { image } });
  }

  let whatsapp = 'off';
  if (config.whatsapp.enabled) {
    // Réservation atomique : deux envois simultanés ne produisent pas deux messages
    const { count } = await prisma.order.updateMany({ where: { id: order.id, whatsappSentAt: null }, data: { whatsappSentAt: new Date() } });
    if (count === 0) whatsapp = 'sent';
    else {
      try {
        const shop = await prisma.shopInfo.findUnique({ where: { id: 1 } });
        await sendOrder({
          to: shop?.whatsapp,
          imagePath: path.join(config.uploadDir, path.basename(image)),
          caption: buildOrderMessage({ ...order, image }, order.user, { baseUrl: baseUrlOf(req), shop }),
          summary: { id: `n° ${order.id}`, client: clientLabel(order.user), pickup: pickupLabel(order.pickupAt), total: `${fmt(order.total)} FCFA` },
        });
        whatsapp = 'sent';
      } catch (err) {
        await prisma.order.update({ where: { id: order.id }, data: { whatsappSentAt: null } });
        console.error(`WhatsApp (commande n° ${order.id}) non envoyé : ${err.message}`);
        whatsapp = 'failed';
      }
    }
  }
  res.json({ image, whatsapp });
});

// GET /api/orders/my — commandes du client connecté
const listMine = asyncHandler(async (req, res) => {
  const orders = await prisma.order.findMany({
    where: { userId: req.user.id },
    include: orderInclude,
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  res.json(orders);
});

// GET /api/orders/:id/whatsapp — message et lien WhatsApp d'une commande (la sienne, ou n'importe laquelle pour l'admin)
const whatsapp = asyncHandler(async (req, res) => {
  const order = await prisma.order.findUnique({ where: { id: req.params.id }, include: orderInclude });
  if (!order || (req.user.role !== 'ADMIN' && order.userId !== req.user.id)) throw new HttpError(404, 'order_not_found');
  const shop = await prisma.shopInfo.findUnique({ where: { id: 1 } });
  if (!order.token) {
    // anciennes commandes (avant le reçu public) : on crée le lien à la demande
    order.token = crypto.randomBytes(12).toString('hex');
    await prisma.order.update({ where: { id: order.id }, data: { token: order.token } });
  }
  const message = buildOrderMessage(order, order.user, { baseUrl: baseUrlOf(req), shop });
  res.json({
    whatsappMessage: message,
    whatsappUrl: buildWhatsappUrl(shop?.whatsapp, message),
    whatsappApi: config.whatsapp.enabled,
    whatsappSent: Boolean(order.whatsappSentAt),
    receiptUrl: receiptUrl(order, baseUrlOf(req)),
  });
});

// GET /api/orders/:id — le client ne voit que ses commandes, l'admin voit tout
const getOne = asyncHandler(async (req, res) => {
  const order = await prisma.order.findUnique({ where: { id: req.params.id }, include: orderInclude });
  // 404 (et non 403) pour ne pas révéler l'existence des commandes des autres
  if (!order || (req.user.role !== 'ADMIN' && order.userId !== req.user.id)) throw new HttpError(404, 'order_not_found');
  res.json(order);
});

// GET /api/orders?status=&client=&from=&to=&page=&limit= (admin) — « client » = numéro ou nom
const listAll = asyncHandler(async (req, res) => {
  const q = req.query;
  const clientFilter = q.client
    ? looksLikePhone(q.client)
      ? { user: { phone: { contains: digitsOf(q.client) } } }
      : { user: { OR: [{ firstName: { contains: q.client } }, { lastName: { contains: q.client } }] } }
    : {};
  const where = {
    ...(q.status && { status: q.status }),
    ...clientFilter,
    ...((q.from || q.to) && {
      createdAt: {
        ...(q.from && { gte: new Date(`${q.from}T00:00:00.000Z`) }),
        ...(q.to && { lte: new Date(`${q.to}T23:59:59.999Z`) }),
      },
    }),
  };
  const [items, total, pendingCount] = await Promise.all([
    prisma.order.findMany({ where, include: orderInclude, orderBy: { createdAt: 'desc' }, ...paginate(q) }),
    prisma.order.count({ where }),
    prisma.order.count({ where: { status: 'EN_ATTENTE' } }),
  ]);
  res.json({ ...pageResult(items, total, q), pendingCount });
});

// GET /api/orders/pending-count — pastille de la sidebar admin
const pendingCount = asyncHandler(async (_req, res) => {
  res.json({ count: await prisma.order.count({ where: { status: 'EN_ATTENTE' } }) });
});

// Applique un changement de statut en gardant le stock cohérent :
// annuler remet les articles en stock, réactiver une commande annulée les retire à nouveau.
async function applyStatus(tx, order, status) {
  const wasCancelled = order.status === 'ANNULEE';
  const willCancel = status === 'ANNULEE';

  if (!wasCancelled && willCancel) {
    for (const it of order.items) {
      await tx.article.update({ where: { id: it.articleId }, data: { stock: { increment: it.quantity } } });
    }
  } else if (wasCancelled && !willCancel) {
    for (const it of order.items) {
      const { count } = await tx.article.updateMany({
        where: { id: it.articleId, stock: { gte: it.quantity } },
        data: { stock: { decrement: it.quantity } },
      });
      if (count === 0) throw new HttpError(409, 'reactivate_no_stock');
    }
  }
  await tx.order.update({ where: { id: order.id }, data: { status } });
}

// PATCH /api/orders/:id/status (admin) — le client est prévenu par notification
const updateStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  let changed = false;

  const order = await prisma.$transaction(async (tx) => {
    const current = await tx.order.findUnique({ where: { id }, include: { items: true } });
    if (!current) throw new HttpError(404, 'order_not_found');
    // Une commande récupérée est partie avec le client : l'annuler remettrait en stock des articles qui ne sont plus là.
    // (Une erreur de clic « Récupérée » peut toujours être corrigée vers un autre statut, sans toucher au stock.)
    if (current.status === 'RECUPEREE' && status === 'ANNULEE') throw new HttpError(409, 'order_picked_up');
    if (current.status !== status) {
      await applyStatus(tx, current, status);
      changed = true;
    }
    return tx.order.findUnique({ where: { id }, include: orderInclude });
  });

  if (changed) {
    await notifyUser(order.userId, status === 'ANNULEE' ? 'ORDER_CANCELLED_BY_ADMIN' : 'ORDER_STATUS_CHANGED', { orderId: order.id, status, pickupAt: order.pickupAt });
  }
  res.json(order);
});

// PATCH /api/orders/:id/cancel (client) — seulement « en attente » ou « confirmée », et seulement SA commande
const cancelMine = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const order = await prisma.$transaction(async (tx) => {
    const current = await tx.order.findUnique({ where: { id }, include: { items: true } });
    if (!current || current.userId !== req.user.id) throw new HttpError(404, 'order_not_found');
    if (!CLIENT_CANCELLABLE.includes(current.status)) throw new HttpError(409, 'order_not_cancellable');
    await applyStatus(tx, current, 'ANNULEE');
    return tx.order.findUnique({ where: { id }, include: orderInclude });
  });

  await notifyAdmins('ORDER_CANCELLED_BY_CLIENT', { orderId: order.id, clientName: clientLabel(order.user) });
  res.json(order);
});

module.exports = { create, attachImage, listMine, whatsapp, getOne, listAll, pendingCount, updateStatus, cancelMine };
