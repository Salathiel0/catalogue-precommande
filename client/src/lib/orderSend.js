// Envoi d'une commande à la boutique.
// 1. Le bon de commande (image avec photos, prix, retrait, total, note) est dessiné puis enregistré sur le serveur.
//    - API WhatsApp Business active : le serveur l'envoie aussitôt à la boutique ('sent').
//    - sinon : le message WhatsApp contient le lien du bon, dont l'aperçu montre cette image.
// 2. Sans API, WhatsApp s'ouvre dans la conversation de la boutique, message complet prêt à envoyer.
import { api } from './api';
import { renderOrderImage, takeBon, rememberBon } from './orderImage';

const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve('pending'), ms))]);

// Renvoie 'sent' | 'off' | 'failed' | 'pending' (encore en cours après le délai : la page de confirmation reprendra)
export async function uploadBon(order, shop, timeoutMs = 10000) {
  const job = (async () => {
    try {
      const file = takeBon(order.id) || (await renderOrderImage(order, shop));
      rememberBon(order.id, file);
      const form = new FormData();
      form.append('image', file);
      const r = await api.post(`/api/orders/${order.id}/image`, form);
      return r.whatsapp || 'off';
    } catch {
      return 'error';
    }
  })();
  return withTimeout(job, timeoutMs);
}

// Onglet ouvert pendant le clic (sinon le navigateur le bloque), avec un écran d'attente le temps de préparer la commande
export function openPendingWindow(shopName) {
  const win = window.open('', '_blank');
  if (!win) return null;
  try {
    win.opener = null;
    win.document.title = 'Envoi de votre commande…';
    win.document.body.innerHTML = `
      <div style="font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:90vh;text-align:center;color:#14173a">
        <div>
          <div style="width:46px;height:46px;margin:0 auto 18px;border:5px solid #dfe3f0;border-top-color:#25d366;border-radius:50%;animation:s 0.8s linear infinite"></div>
          <h1 style="font-size:1.3rem;margin:0 0 6px">Préparation de votre commande…</h1>
          <p style="color:#565c7e;margin:0">WhatsApp va s'ouvrir dans la conversation de ${escapeHtml(shopName || 'la boutique')}.</p>
        </div>
      </div>
      <style>@keyframes s{to{transform:rotate(360deg)}}</style>`;
  } catch {
    /* écran d'attente facultatif */
  }
  return win;
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const waKey = (id) => `catalogue_wa_${id}`;
