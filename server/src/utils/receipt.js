// Bon de commande public (page web sans connexion), ouvert depuis le lien du message WhatsApp.
// Les balises « og: » font que WhatsApp affiche un aperçu avec le bon de commande en image.
// Aucune donnée sensible : ni le téléphone du client, ni d'information de compte (lien secret, non indexé).
const { T: t } = require('./serverTexts');
const { fmt, photoUrl, pickupLabel, orderedLabel } = require('./whatsapp');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => `${fmt(n)} FCFA`;
const TONE = { EN_ATTENTE: ['#fdebd0', '#7a3a04'], CONFIRMEE: ['#dbe6ff', '#1d3a8a'], PRETE: ['#e9ddff', '#4b2a8a'], RECUPEREE: ['#d9f2e8', '#0d5c3d'], ANNULEE: ['#fde0e0', '#8a1d1d'] };

function renderReceipt({ order, shop, baseUrl }) {
  const clientName = `${order.user.firstName || ''} ${order.user.lastName || ''}`.trim();
  const units = order.items.reduce((s, it) => s + it.quantity, 0);
  const pickup = pickupLabel(order.pickupAt);
  const preview = photoUrl(order.image, baseUrl) || order.items.map((it) => photoUrl(it.article.image, baseUrl)).find(Boolean);
  const title = `Commande n° ${order.id}${shop?.name ? ` · ${shop.name}` : ''}`;
  const description = `${clientName ? `${clientName} · ` : ''}${units} article${units > 1 ? 's' : ''} · Total ${money(order.total)}${pickup ? ` · Retrait ${pickup}` : ''}`;
  const [bg, fg] = TONE[order.status] || TONE.EN_ATTENTE;
  const address = [shop?.address, shop?.city].filter(Boolean).join(', ');

  const rows = order.items
    .map((it) => {
      const photo = photoUrl(it.article.image, baseUrl);
      return `<tr>
        <td class="ph">${photo ? `<img src="${esc(photo)}" alt="" loading="lazy">` : '<span></span>'}</td>
        <td><strong>${esc(it.article.name)}</strong><small>${it.quantity} × ${money(it.unitPrice)}</small></td>
        <td class="num">${money(it.unitPrice * it.quantity)}</td></tr>`;
    })
    .join('');

  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="robots" content="noindex, nofollow">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
${preview ? `<meta property="og:image" content="${esc(preview)}">` : ''}
<style>
*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;background:#f4f5fb;color:#14173a}
main{max-width:620px;margin:0 auto;padding:1rem}
.card{background:#fff;border:1px solid #dcdff0;border-radius:16px;padding:1.1rem 1.2rem;margin-bottom:.9rem}
.head{display:flex;justify-content:space-between;align-items:flex-start;gap:1rem}
h1{font-size:1.35rem;margin:0}.muted{color:#565c7e}.small{font-size:.85rem}
.badge{display:inline-block;border-radius:99px;padding:.2rem .75rem;font-weight:600;font-size:.8rem;white-space:nowrap;background:${bg};color:${fg}}
h2{font-size:.78rem;letter-spacing:.06em;text-transform:uppercase;color:#565c7e;margin:0 0 .5rem}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:1rem}@media(max-width:520px){.grid{grid-template-columns:1fr}}
.grid p{margin:.1rem 0}
table{width:100%;border-collapse:collapse}td{padding:.6rem 0;border-top:1px solid #eceef8;vertical-align:middle}tr:first-child td{border-top:0}
td.ph{width:72px;padding-right:.8rem}td.ph img,td.ph span{display:block;width:60px;height:60px;border-radius:10px;object-fit:cover;background:#eceef8}
td small{display:block;color:#565c7e}td.num{text-align:right;font-weight:600;white-space:nowrap;padding-left:.8rem}
.total{display:flex;justify-content:space-between;align-items:center;font-size:1.2rem;font-weight:800;margin-top:.6rem;padding-top:.8rem;border-top:2px solid #14173a}
.note{background:#fff8e6;border-color:#f2dfae;white-space:pre-wrap}
.bon{display:block;width:100%;height:auto;border-radius:12px}
footer{text-align:center;color:#565c7e;font-size:.8rem;padding:.5rem 0 1.5rem}
</style></head><body><main>
<div class="card"><div class="head"><div>
<h1>Commande n° ${order.id}</h1>
<div class="muted small">${esc(shop?.name || '')}${shop?.name ? ' · ' : ''}passée le ${esc(orderedLabel(order.createdAt))}</div>
</div><span class="badge">${esc(t.status[order.status] || order.status)}</span></div></div>

<div class="card grid">
<div><h2>Client</h2><p><strong>${esc(clientName || '—')}</strong></p></div>
<div><h2>Retrait en boutique</h2><p><strong>${esc(pickup || '—')}</strong></p>${address ? `<p class="muted small">${esc(address)}</p>` : ''}</div>
</div>

<div class="card"><h2>Articles (${units})</h2><table>${rows}</table>
<div class="total"><span>Total à payer</span><span>${money(order.total)}</span></div>
<p class="muted small">Paiement en boutique, au moment du retrait.</p></div>

${order.note ? `<div class="card note"><h2>Note du client</h2>${esc(order.note)}</div>` : ''}
${order.image ? `<div class="card"><h2>Bon de commande</h2><img class="bon" src="${esc(photoUrl(order.image, baseUrl))}" alt="Bon de commande n° ${order.id}"></div>` : ''}
<footer>${esc(shop?.name || '')}${shop?.hours ? ` · ${esc(shop.hours)}` : ''}</footer>
</main></body></html>`;
}

module.exports = { renderReceipt };
