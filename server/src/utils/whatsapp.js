// Message WhatsApp d'une commande, envoyé à la boutique (en français), et lien wa.me.
//
// Le message est structuré en rubriques, pour que la boutique ait toutes les informations sans rien demander :
//   en-tête (n° de commande, boutique, statut) · CLIENT · RETRAIT EN BOUTIQUE · ARTICLES · TOTAL · NOTE · BON DE COMMANDE.
// Le lien du bon de commande (reçu public) s'affiche dans WhatsApp avec l'aperçu du bon en image (photos des articles).
//
// Envoi :
//  - API WhatsApp Business configurée : automatique, le bon en image avec ce texte en légende (utils/whatsappApi.js) ;
//  - sinon : WhatsApp s'ouvre directement dans la conversation de la boutique (lien wa.me), message prêt à envoyer.
const config = require('../config');
const { digitsOf, formatIntlPhone, normalizePhone } = require('./phone');
const { LOCALE } = require('./serverTexts');

// Les prix s'écrivent toujours de la même façon (« 25 000 FCFA »)
const fmt = (n) => new Intl.NumberFormat('fr-FR').format(n).replace(/[  ]/g, ' ');
const money = (n) => `${fmt(n)} FCFA`;

const fullName = (user) => `${user?.firstName || ''} ${user?.lastName || ''}`.trim();
const clientLabel = (user) => {
  const name = fullName(user);
  return name ? `${name} (${formatIntlPhone(user.phone)})` : formatIntlPhone(user.phone);
};

// Retrait : l'heure est celle de la boutique, enregistrée telle quelle (aucun fuseau appliqué)
const pickupDate = (pickupAt) =>
  new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(pickupAt));
const pickupTime = (pickupAt) => new Date(pickupAt).toISOString().slice(11, 16).replace(':', 'h');
const pickupLabel = (pickupAt) => (pickupAt ? `${pickupDate(pickupAt)} à ${pickupTime(pickupAt)}` : null);

// Date et heure de la commande, à l'heure de la boutique
const orderedLabel = (createdAt) => {
  const shifted = new Date(new Date(createdAt).getTime() + config.shopUtcOffsetMinutes * 60000);
  const date = new Intl.DateTimeFormat(LOCALE, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(shifted);
  return `${date} à ${shifted.toISOString().slice(11, 16).replace(':', 'h')}`;
};

// Lien public vers une image du site : photo envoyée (/uploads/…) ou photo de démonstration (/demo/…)
const photoUrl = (image, baseUrl) => (image && /^\/(uploads|demo)\//.test(image) && baseUrl ? `${baseUrl}${image}` : null);
const receiptUrl = (order, baseUrl) => (order.token && baseUrl ? `${baseUrl}/api/r/${order.token}` : null);

function buildOrderMessage(order, user, { baseUrl, shop } = {}) {
  const L = [];
  const units = order.items.reduce((s, it) => s + it.quantity, 0);

  L.push(`🛍️ *NOUVELLE COMMANDE N° ${order.id}*`);
  L.push(`${shop?.name ? `${shop.name} · ` : ''}⏳ En attente de votre confirmation`);

  L.push('', '👤 *CLIENT*');
  L.push(`• Nom : ${fullName(user) || '—'}`);
  L.push(`• WhatsApp : ${formatIntlPhone(user.phone)}`);
  L.push(`• Commande passée le : ${orderedLabel(order.createdAt)}`);

  if (order.pickupAt) {
    L.push('', '📅 *RETRAIT EN BOUTIQUE*');
    L.push(`• Date : ${pickupDate(order.pickupAt)}`);
    L.push(`• Heure : ${pickupTime(order.pickupAt)}`);
    const address = [shop?.address, shop?.city].filter(Boolean).join(', ');
    if (address) L.push(`• Lieu : ${address}`);
  }

  L.push('', `📦 *ARTICLES* (${units} article${units > 1 ? 's' : ''})`);
  order.items.forEach((it, i) => {
    L.push(`${i + 1}. *${it.article.name}*`);
    L.push(`    ${it.quantity} × ${money(it.unitPrice)} = *${money(it.unitPrice * it.quantity)}*`);
  });

  L.push('', `💰 *TOTAL À PAYER : ${money(order.total)}*`);
  L.push('💳 Paiement en boutique, au moment du retrait');

  if (order.note) L.push('', '📝 *NOTE DU CLIENT*', order.note);

  const link = receiptUrl(order, baseUrl);
  if (link) L.push('', '🧾 *Bon de commande avec les photos :*', link);

  L.push('', '✅ Merci de confirmer la commande en répondant à ce message.');
  return L.join('\n');
}

// Lien qui ouvre directement la conversation WhatsApp de la boutique, message pré-rempli.
// Retourne null si la boutique n'a pas encore renseigné son numéro WhatsApp.
function buildWhatsappUrl(adminWhatsapp, message) {
  const number = digitsOf(adminWhatsapp);
  if (!number) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

module.exports = { buildOrderMessage, buildWhatsappUrl, clientLabel, pickupLabel, orderedLabel, photoUrl, receiptUrl, fmt, money, normalizePhone };
