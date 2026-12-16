// Rappel de retrait : le client reçoit une notification environ 2 heures avant l'heure de retrait choisie
// (commandes confirmées ou prêtes, une seule fois par commande). Vérification toutes les 5 minutes.
const prisma = require('../prisma');
const config = require('../config');
const { notifyUser } = require('./notify');

const LEAD_MS = 2 * 3600 * 1000; // 2 h avant le retrait
const EVERY_MS = 5 * 60 * 1000;

async function sendDueReminders() {
  // L'heure de retrait est l'heure de la boutique enregistrée telle quelle : on compare avec « maintenant » à l'heure de la boutique
  const nowLocal = new Date(Date.now() + config.shopUtcOffsetMinutes * 60000);
  const due = await prisma.order.findMany({
    where: {
      status: { in: ['CONFIRMEE', 'PRETE'] },
      reminderSentAt: null,
      pickupAt: { gt: nowLocal, lte: new Date(nowLocal.getTime() + LEAD_MS) },
    },
    select: { id: true, userId: true, total: true, pickupAt: true },
    take: 200,
  });
  if (!due.length) return 0;
  const shop = await prisma.shopInfo.findUnique({ where: { id: 1 }, select: { name: true } });
  let sent = 0;
  for (const o of due) {
    // Réservation atomique : un seul rappel, même si deux serveurs tournent en même temps
    const { count } = await prisma.order.updateMany({ where: { id: o.id, reminderSentAt: null }, data: { reminderSentAt: new Date() } });
    if (!count) continue;
    await notifyUser(o.userId, 'ORDER_PICKUP_REMINDER', { orderId: o.id, total: o.total, pickupAt: o.pickupAt, shopName: shop?.name });
    sent += 1;
  }
  return sent;
}

function startReminders() {
  const run = () => sendDueReminders().catch((err) => console.error('Rappels de retrait :', err.message));
  setTimeout(run, 15000); // peu après le démarrage
  const timer = setInterval(run, EVERY_MS);
  timer.unref();
  return timer;
}

module.exports = { startReminders, sendDueReminders };
