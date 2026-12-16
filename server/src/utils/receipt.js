// Reçu public d'une commande (page web simple, sans connexion), lien partagé dans le message WhatsApp.
// Les balises « og: » font que WhatsApp affiche un aperçu avec la photo du premier article.
const { T: t, fill } = require('./serverTexts');
const { fmt, photoUrl, pickupLabel } = require('./whatsapp');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function renderReceipt({ order, shop, baseUrl }) {
  const clientName = `${order.user.firstName || ''} ${order.user.lastName || ''}`.trim();
  const units = order.items.reduce((s, it) => s + it.quantity, 0);
  const pickup = pickupLabel(order.pickupAt);
  // Aperçu WhatsApp : le bon de commande en image s'il existe, sinon la photo du premier article
  const firstPhoto = photoUrl(order.image, baseUrl) || order.items.map((it) => photoUrl(it.article.image, baseUrl)).find(Boolean);
  const title = `${shop?.name || ''} · ${fill(t.receiptTitle, { id: order.id })}`;
  const description = fill(t.ogDescription, { n: units, total: `${fmt(order.total)} FCFA`, pickup: pickup || '—' });

  const rows = order.items.map((it) => {
    const photo = photoUrl(it.article.image, baseUrl);
    return `<li>${photo ? `<img src="${esc(photo)}" alt="" loading="lazy">` : '<span class="ph"></span>'}
      <div><strong>${esc(it.article.name)}</strong>
      <span>${esc(t.unitPrice)} : ${fmt(it.unitPrice)} FCFA · ${esc(t.quantity)} : ${it.quantity}</span></div>
      <b>${fmt(it.unitPrice * it.quantity)} FCFA</b></li>`;
  }).join('');

  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="robots" content="noindex">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
${firstPhoto ? `<meta property="og:image" content="${esc(firstPhoto)}">` : ''}
<style>
body{margin:0;font:16px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,'Noto Sans SC',sans-serif;background:#f4f5fb;color:#14173a}
main{max-width:560px;margin:0 auto;padding:1.25rem}
.card{background:#fff;border:1px solid #dcdff0;border-radius:18px;padding:1.1rem;margin-bottom:1rem}
h1{font-size:1.3rem;margin:0 0 .15rem}.muted{color:#565c7e;font-size:.9rem}
.badge{display:inline-block;background:#fdebd0;color:#9a4a05;border-radius:99px;padding:.15rem .7rem;font-weight:600;font-size:.8rem}
.wait{background:#fdebd0;color:#7a3a04;border-radius:12px;padding:.7rem .9rem;margin:.8rem 0 0;font-weight:500}
ul{list-style:none;margin:0;padding:0;display:grid;gap:.8rem}li{display:grid;grid-template-columns:64px 1fr auto;gap:.8rem;align-items:center}
li img,.ph{width:64px;height:64px;border-radius:12px;object-fit:cover;background:#eceef8}li span{display:block;color:#565c7e;font-size:.82rem}
.bon{display:block;width:100%;height:auto;border-radius:12px}
.total{display:flex;justify-content:space-between;font-size:1.15rem;font-weight:700;margin-top:1rem;padding-top:.8rem;border-top:1px dashed #dcdff0}
</style></head><body><main>
<div class="card"><h1>${esc(shop?.name || '')}</h1>
<div class="muted">${esc(fill(t.receiptTitle, { id: order.id }))}${clientName ? ` · ${esc(fill(t.receiptFor, { name: clientName }))}` : ''}</div>
<p><span class="badge">${esc(t.status[order.status] || order.status)}</span></p>
${pickup ? `<div><strong>${esc(t.pickup)}</strong><br>${esc(pickup)}</div>` : ''}
${order.status === 'EN_ATTENTE' ? `<div class="wait">⏳ ${esc(t.waitingNotice)}</div>` : ''}</div>
${order.image ? `<div class="card"><img class="bon" src="${esc(photoUrl(order.image, baseUrl))}" alt="${esc(fill(t.receiptTitle, { id: order.id }))}"></div>` : ''}
<div class="card"><ul>${rows}</ul><div class="total"><span>${esc(t.total)}</span><span>${fmt(order.total)} FCFA</span></div></div>
</main></body></html>`;
}

module.exports = { renderReceipt };
