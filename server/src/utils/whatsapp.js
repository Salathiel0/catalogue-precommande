// Message WhatsApp de commande (en français) et lien wa.me.
//
// Limite de WhatsApp : un lien wa.me ne peut contenir que du TEXTE, jamais d'image. Le message contient donc :
//  - le lien du REÇU de la commande, placé en premier : WhatsApp en affiche un aperçu avec la photo ;
//  - pour chaque article : nom, prix unitaire, quantité, sous-total et lien de sa photo.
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

// Lien public vers la photo d'un article (null si pas de photo hébergée)
const photoUrl = (image, baseUrl) => (image && image.startsWith('/uploads/') && baseUrl ? `${baseUrl}${image}` : null);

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
    lines.push(`*${i + 1}. ${it.article.name}*`);
    lines.push(`   • ${t.unitPrice} : ${fmt(it.unitPrice)} FCFA`);
    lines.push(`   • ${t.quantity} : ${it.quantity}`);
    lines.push(`   • ${t.subtotal} : ${fmt(it.unitPrice * it.quantity)} FCFA`);
    const photo = photoUrl(it.article.image, baseUrl);
    if (photo) lines.push(`   📷 ${photo}`);
    lines.push('');
  });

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
