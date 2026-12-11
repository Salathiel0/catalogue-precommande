// Création des notifications (en base) puis envoi immédiat au navigateur du destinataire
const prisma = require('../prisma');
const { push } = require('./sse');

const STATUS_FR = { EN_ATTENTE: 'En attente', CONFIRMEE: 'Confirmée', PRETE: 'Prête en boutique', RECUPEREE: 'Récupérée', ANNULEE: 'Annulée' };

// Texte français de repli ; l'interface affiche le texte traduit à partir de `type` et `data`
const textFor = (type, d) => {
  switch (type) {
    case 'ORDER_CREATED': return `Nouvelle commande n° ${d.orderId} de ${d.clientName}.`;
    case 'ORDER_CANCELLED_BY_CLIENT': return `${d.clientName} a annulé la commande n° ${d.orderId}.`;
    case 'ORDER_STATUS_CHANGED': return `Votre commande n° ${d.orderId} est maintenant : ${STATUS_FR[d.status] || d.status}.`;
    case 'ORDER_CANCELLED_BY_ADMIN': return `Votre commande n° ${d.orderId} a été annulée par la boutique.`;
    default: return '';
  }
};

const view = (n) => ({ id: n.id, type: n.type, message: n.message, data: safeParse(n.data), read: n.read, createdAt: n.createdAt });
const safeParse = (json) => {
  try {
    return JSON.parse(json || '{}');
  } catch {
    return {};
  }
};

// Une notification ne doit jamais faire échouer l'action principale (commande, annulation…) : erreurs avalées
async function notifyUser(userId, type, data) {
  try {
    const n = await prisma.notification.create({ data: { userId, type, message: textFor(type, data), data: JSON.stringify(data) } });
    push(userId, view(n));
  } catch (err) {
    console.error('Notification non envoyée :', err.message);
  }
}

async function notifyAdmins(type, data) {
  try {
    const admins = await prisma.user.findMany({ where: { role: 'ADMIN' }, select: { id: true } });
    await Promise.all(admins.map((a) => notifyUser(a.id, type, data)));
  } catch (err) {
    console.error('Notification admin non envoyée :', err.message);
  }
}

module.exports = { notifyUser, notifyAdmins, view, textFor };
