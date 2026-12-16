// Notifications : enregistrées en base, puis envoyées tout de suite
//  - dans le site ouvert (temps réel : cloche, bandeau, son) ;
//  - sur l'appareil, même site fermé (notification système du téléphone ou de l'ordinateur).
// Chaque notification a un titre, un texte détaillé et un lien vers la page concernée.
const prisma = require('../prisma');
const config = require('../config');
const { push } = require('./sse');
const { sendToUser } = require('./webPush');

const STATUS_FR = { EN_ATTENTE: 'En attente', CONFIRMEE: 'Confirmée', PRETE: 'Prête en boutique', RECUPEREE: 'Récupérée', ANNULEE: 'Annulée' };

const money = (n) => `${new Intl.NumberFormat('fr-FR').format(Math.round(n || 0)).replace(/[  ]/g, ' ')} FCFA`;
// Heure de retrait : heure de la boutique, enregistrée telle quelle (aucun fuseau appliqué)
const hour = (d) => new Date(d).toISOString().slice(11, 16).replace(':', 'h');
const day = (d) => new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d));
const pickup = (d) => (d ? `${day(d)} à ${hour(d)}` : '');
// « aujourd'hui », « demain » ou la date, selon le jour de la boutique
const pickupRelative = (d) => {
  const shopToday = new Date(Date.now() + config.shopUtcOffsetMinutes * 60000).toISOString().slice(0, 10);
  const target = new Date(d).toISOString().slice(0, 10);
  const tomorrow = new Date(Date.parse(shopToday) + 86400000).toISOString().slice(0, 10);
  if (target === shopToday) return `aujourd’hui à ${hour(d)}`;
  if (target === tomorrow) return `demain à ${hour(d)}`;
  return `le ${pickup(d)}`;
};
const orderPage = (role, id) => (role === 'ADMIN' ? `/admin/orders?order=${id}` : `/my-orders?order=${id}`);

// Contenu de chaque type de notification (calculé à l'affichage : les anciennes notifications en profitent aussi)
function content(type, d) {
  const n = d.orderId;
  switch (type) {
    case 'ORDER_CREATED':
      return {
        title: `Nouvelle commande n° ${n}`,
        body: [d.clientName, d.total != null && money(d.total), d.pickupAt && `retrait ${pickup(d.pickupAt)}`].filter(Boolean).join(' · '),
        url: orderPage('ADMIN', n),
      };
    case 'ORDER_CANCELLED_BY_CLIENT':
      return { title: `Commande n° ${n} annulée par le client`, body: `${d.clientName} a annulé sa commande. Les articles sont de nouveau en stock.`, url: orderPage('ADMIN', n) };
    case 'ORDER_STATUS_CHANGED': {
      const when = d.pickupAt ? ` Retrait prévu ${pickupRelative(d.pickupAt)}.` : '';
      switch (d.status) {
        case 'CONFIRMEE': return { title: `Commande n° ${n} confirmée`, body: `La boutique a confirmé votre commande.${when}`, url: orderPage('CLIENT', n) };
        case 'PRETE': return { title: `Votre commande n° ${n} est prête`, body: `Elle vous attend en boutique.${when}`, url: orderPage('CLIENT', n) };
        case 'RECUPEREE': return { title: `Commande n° ${n} récupérée`, body: 'Merci pour votre achat et à bientôt !', url: orderPage('CLIENT', n) };
        default: return { title: `Commande n° ${n} : ${STATUS_FR[d.status] || d.status}`, body: `Le statut de votre commande est maintenant « ${STATUS_FR[d.status] || d.status} ».`, url: orderPage('CLIENT', n) };
      }
    }
    case 'ORDER_CANCELLED_BY_ADMIN':
      return { title: `Commande n° ${n} annulée`, body: 'La boutique a annulé votre commande. Contactez-la sur WhatsApp pour en savoir plus.', url: orderPage('CLIENT', n) };
    case 'ORDER_PICKUP_REMINDER':
      return {
        title: `Rappel : retrait ${pickupRelative(d.pickupAt)}`,
        body: `Votre commande n° ${n}${d.total != null ? ` (${money(d.total)})` : ''} vous attend${d.shopName ? ` chez ${d.shopName}` : ' en boutique'}.`,
        url: orderPage('CLIENT', n),
      };
    case 'STOCK_OUT':
      return {
        title: d.names?.length > 1 ? `${d.names.length} articles épuisés` : 'Article épuisé',
        body: `${(d.names || []).map((x) => `« ${x} »`).join(', ')} ${d.names?.length > 1 ? 'ne sont' : 'n’est'} plus en stock${n ? ` (commande n° ${n})` : ''}.`,
        url: '/admin/articles',
      };
    case 'CLIENT_REGISTERED':
      return { title: 'Nouveau client', body: `${d.clientName} vient de créer son compte.`, url: '/admin/clients' };
    case 'TEST':
      return { title: 'Notifications activées', body: 'Vous recevrez ici les nouveautés de vos commandes, même site fermé.', url: d.url || '/' };
    default:
      return { title: 'Notification', body: '', url: '/' };
  }
}

const safeParse = (json) => {
  try {
    return JSON.parse(json || '{}');
  } catch {
    return {};
  }
};

const view = (n) => {
  const data = safeParse(n.data);
  const c = content(n.type, data);
  return { id: n.id, type: n.type, title: c.title, body: c.body || n.message, url: c.url, message: n.message, data, read: n.read, createdAt: n.createdAt };
};

// Une notification ne doit jamais faire échouer l'action principale (commande, annulation…) : erreurs avalées
async function notifyUser(userId, type, data) {
  try {
    const c = content(type, data);
    const n = await prisma.notification.create({ data: { userId, type, message: [c.title, c.body].filter(Boolean).join(' — '), data: JSON.stringify(data) } });
    const v = view(n);
    push(userId, v);
    // Notification système : en arrière-plan, sans retarder la réponse
    sendToUser(userId, { id: v.id, type, title: v.title, body: v.body, url: v.url, tag: data.orderId ? `order-${data.orderId}` : `n-${v.id}` });
    return v;
  } catch (err) {
    console.error('Notification non envoyée :', err.message);
    return null;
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

module.exports = { notifyUser, notifyAdmins, view, content };
