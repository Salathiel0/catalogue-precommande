// Texte WhatsApp d'une commande (en français) et lien wa.me.
//
// Ce texte accompagne le BON DE COMMANDE en image (photos, noms, prix, retrait, total) :
//  - envoyé automatiquement par l'API WhatsApp Business si elle est configurée (utils/whatsappApi.js) ;
//  - sinon partagé par le client depuis son téléphone : image + texte dans un seul message ;
//  - sur ordinateur, lien wa.me (texte seul, WhatsApp n'accepte pas d'image dans un lien) : le lien du reçu,
//    placé en premier, s'affiche avec l'aperçu du bon de commande.
const config = require('../config');
const { digitsOf, normalizePhone } = require('./phone');
const { T: t, fill, LOCALE } = require('./serverTexts');

// Les prix s'écrivent toujours de la même façon, quelle que soit la langue (« 25 000 FCFA »)
const fmt = (n) => new Intl.NumberFormat('fr-FR').format(n).replace(/[\u202f\u00a0]/g, ' ');

const clientLabel = (user) => {
  const name = `${user.firstName || ''} ${user.lastName || ''}`.trim();
  return name ? `${name} (+${user.phone})` : `+${user.phone}`;
};

// Date de retrait lisible, ex. « samedi 15 novembre 2026 à 15:00 » (l'heure est celle de la boutique, sans conversion)
const pickupLabel = (pickupAt) => {
  if (!pickupAt) return null;
  const d = new Date(pickupAt);
  const date = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
  return `${date} à ${d.toISOString().slice(11, 16)}`;
};

// Date et heure de la commande, à l'heure de la boutique
const orderedLabel = (createdAt) => {
  const shifted = new Date(new Date(createdAt).getTime() + config.shopUtcOffsetMinutes * 60000);
  return new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }).format(shifted);
};

// Lien public vers une image du site : photo envoyée (/uploads/…) ou photo de démonstration (/demo/…)
const photoUrl = (image, baseUrl) => (image && /^\/(uploads|demo)\//.test(image) && baseUrl ? `${baseUrl}${image}` : null);

function buildOrderMessage(order, user, { baseUrl, shop } = {}) {
  const lines = [`🛒 *${fill(t.orderTitle, { id: order.id })}*`, `⏳ *${t.waiting}*`];

  if (order.token && baseUrl) lines.push('', `🔗 ${t.seeOrder}`, `${baseUrl}/api/r/${order.token}`);

  lines.push('', `👤 *${t.client}* : ${`${user.firstName || ''} ${user.lastName || ''}`.trim() || `+${user.phone}`}`);
  lines.push(`📞 *${t.whatsapp}* : +${user.phone}`);
  lines.push(`🕒 *${t.orderedAt}* : ${orderedLabel(order.createdAt)}`);
  const pickup = pickupLabel(order.pickupAt);
  if (pickup) lines.push(`📅 *${t.pickup}* : ${pickup}`);
  const address = [shop?.address, shop?.city].filter(Boolean).join(', ');
  if (address) lines.push(`📍 *${t.address}* : ${address}`);

  const units = order.items.reduce((s, it) => s + it.quantity, 0);
  lines.push('', `📦 *${fill(t.items, { n: units })}*`);
  order.items.forEach((it, i) => {
    lines.push(`${i + 1}. *${it.article.name}* — ${it.quantity} × ${fmt(it.unitPrice)} = ${fmt(it.unitPrice * it.quantity)} FCFA`);
  });
  lines.push('');
  lines.push('━━━━━━━━━━━━');
  lines.push(`💰 *${t.total} : ${fmt(order.total)} FCFA*`);
  lines.push(`💳 ${t.payment}`);
  lines.push('', `⏳ ${t.thanks}`);
  return lines.join('\n');
}

// Retourne null si la boutique n'a pas encore renseigné son numéro WhatsApp
function buildWhatsappUrl(adminWhatsapp, message) {
  const number = digitsOf(adminWhatsapp);
  if (!number) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

module.exports = { buildOrderMessage, buildWhatsappUrl, clientLabel, pickupLabel, orderedLabel, photoUrl, fmt, normalizePhone };
