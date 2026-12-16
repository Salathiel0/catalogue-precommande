// Bon de commande en UNE image (dessinée dans le navigateur) : photos des articles, noms, quantités, prix,
// date de retrait et total. C'est cette image qui part sur WhatsApp, avec le détail en texte comme légende :
// la boutique reçoit tout dans un seul message, sans photos séparées.
import { assetUrl } from './api';
import { displayName, formatPhone, formatPickup, formatPrice } from './format';

const W = 1080;
const PAD = 56;
const ROW = 210;
const PHOTO = 170;
const MAX_ROWS = 12; // au-delà, une ligne « + N autres articles » (l'image reste lisible)
const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', Arial, sans-serif";
const font = (weight, size) => `${weight} ${size}px ${FONT}`;

// Charge une photo pour la dessiner. createImageBitmap en priorité (rapide, fiable) ; sinon <img> avec délai maximum :
// une photo qui ne charge pas ne doit jamais bloquer le bon de commande (elle est remplacée par un cadre gris).
const withTimeout = (promise, ms) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

async function fetchPhoto(path) {
  try {
    const res = await withTimeout(fetch(assetUrl(path)), 8000);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (typeof createImageBitmap === 'function') {
      try {
        const bmp = await withTimeout(createImageBitmap(blob), 8000);
        return { img: bmp, width: bmp.width, height: bmp.height };
      } catch {
        /* format non pris en charge : on essaie avec <img> */
      }
    }
    const url = URL.createObjectURL(blob);
    const img = new Image();
    await withTimeout(new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = url;
    }), 8000);
    return { img, width: img.naturalWidth, height: img.naturalHeight };
  } catch {
    return null;
  }
}

// Photos gardées en mémoire : le panier les prépare à l'avance (preloadOrderPhotos), le bon se dessine alors
// en une fraction de seconde au moment du clic, et WhatsApp peut s'ouvrir aussitôt.
const photoCache = new Map();
function loadImage(path) {
  if (!path) return Promise.resolve(null);
  if (!photoCache.has(path)) {
    const p = fetchPhoto(path);
    photoCache.set(path, p);
    p.then((photo) => !photo && photoCache.delete(path)); // échec : on réessaiera la prochaine fois
  }
  return photoCache.get(path);
}

export const preloadOrderPhotos = (paths) => paths.filter(Boolean).forEach((p) => loadImage(p));

// Dernier bon dessiné (passé du panier à la page de confirmation, sans le redessiner)
let lastBon = null;
export const rememberBon = (orderId, file) => {
  lastBon = { orderId: Number(orderId), file };
};
export const takeBon = (orderId) => (lastBon && lastBon.orderId === Number(orderId) ? lastBon.file : null);

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Photo recadrée au centre (comme « object-fit: cover »)
function drawCover(ctx, photo, x, y, size) {
  const s = Math.min(photo.width, photo.height);
  const sx = (photo.width - s) / 2;
  const sy = (photo.height - s) / 2;
  ctx.save();
  roundRect(ctx, x, y, size, size, 22);
  ctx.clip();
  ctx.drawImage(photo.img, sx, sy, s, s, x, y, size, size);
  ctx.restore();
}

// Texte sur 2 lignes maximum, coupé avec « … »
function wrap(ctx, text, maxWidth, maxLines = 2) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) line = test;
    else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = lines[maxLines - 1];
    while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last}…`;
  }
  return lines;
}

// JPEG de la toile. toBlob ne répond pas sur certains navigateurs : repli sur toDataURL après 4 s.
async function canvasToJpeg(canvas) {
  try {
    const blob = await withTimeout(new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9)), 4000);
    if (blob) return blob;
  } catch {
    /* repli ci-dessous */
  }
  const [, data] = canvas.toDataURL('image/jpeg', 0.9).split(',');
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: 'image/jpeg' });
}

// order : commande renvoyée par l'API (avec user et items[].article) ; shop : infos boutique (nom, couleur)
export async function renderOrderImage(order, shop) {
  const brand = /^#[0-9a-f]{6}$/i.test(shop?.primaryColor || '') ? shop.primaryColor : '#2b2f8f';
  const shown = order.items.slice(0, MAX_ROWS);
  const extra = order.items.length - shown.length;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  // Note du client (4 lignes au plus), mesurée avant de fixer la hauteur de l'image
  ctx.font = font(500, 28);
  const noteLines = order.note ? wrap(ctx, order.note.replace(/\s+/g, ' '), W - PAD * 2 - 40, 4) : [];
  const noteH = noteLines.length ? 90 + noteLines.length * 38 : 0;
  const H = 190 + 170 + shown.length * ROW + (extra > 0 ? 70 : 0) + 215 + noteH;
  canvas.width = W;
  canvas.height = H;
  ctx.textBaseline = 'alphabetic';

  // Fond et en-tête
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = brand;
  ctx.fillRect(0, 0, W, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = font(800, 50);
  ctx.fillText(wrap(ctx, shop?.name || 'Boutique', W - PAD * 2, 1)[0], PAD, 88);
  ctx.font = font(500, 32);
  ctx.globalAlpha = 0.9;
  ctx.fillText(`Bon de commande n° ${order.id} · en attente de confirmation`, PAD, 145);
  ctx.globalAlpha = 1;

  // Client et retrait
  let y = 250;
  ctx.fillStyle = '#565c7e';
  ctx.font = font(500, 28);
  ctx.fillText('Client', PAD, y);
  ctx.fillText('Retrait en boutique', W / 2, y);
  ctx.fillStyle = '#14173a';
  ctx.font = font(700, 32);
  ctx.fillText(wrap(ctx, displayName(order.user), W / 2 - PAD - 20, 1)[0], PAD, y + 44);
  ctx.fillText(wrap(ctx, order.pickupAt ? formatPickup(order.pickupAt) : '—', W / 2 - PAD, 1)[0], W / 2, y + 44);
  ctx.fillStyle = '#565c7e';
  ctx.font = font(500, 26);
  ctx.fillText(formatPhone(order.user?.phone), PAD, y + 84);

  // Articles
  y = 360;
  ctx.strokeStyle = '#e3e5f2';
  ctx.lineWidth = 2;
  const photos = await Promise.all(shown.map((it) => loadImage(it.article?.image)));
  shown.forEach((it, i) => {
    const top = y + i * ROW;
    ctx.beginPath();
    ctx.moveTo(PAD, top);
    ctx.lineTo(W - PAD, top);
    ctx.stroke();

    const px = PAD;
    const py = top + (ROW - PHOTO) / 2;
    if (photos[i]) drawCover(ctx, photos[i], px, py, PHOTO);
    else {
      ctx.fillStyle = '#eceef8';
      roundRect(ctx, px, py, PHOTO, PHOTO, 22);
      ctx.fill();
    }

    const tx = px + PHOTO + 34;
    const sub = formatPrice(it.unitPrice * it.quantity);
    ctx.font = font(800, 34);
    const subWidth = ctx.measureText(sub).width;
    ctx.fillStyle = '#14173a';
    ctx.fillText(sub, W - PAD - subWidth, top + ROW / 2 + 12);

    ctx.font = font(700, 34);
    const nameLines = wrap(ctx, it.article?.name || 'Article', W - PAD - tx - subWidth - 30, 2);
    nameLines.forEach((line, k) => ctx.fillText(line, tx, top + 78 + k * 42));
    ctx.fillStyle = '#565c7e';
    ctx.font = font(500, 28);
    ctx.fillText(`${it.quantity} × ${formatPrice(it.unitPrice)}`, tx, top + 78 + nameLines.length * 42 + 10);
  });
  y += shown.length * ROW;

  if (extra > 0) {
    ctx.fillStyle = '#565c7e';
    ctx.font = font(600, 28);
    ctx.fillText(`+ ${extra} autre(s) article(s) : voir le détail dans le message`, PAD, y + 46);
    y += 70;
  }

  // Total
  ctx.fillStyle = '#f2f3fb';
  ctx.fillRect(0, y + 20, W, 110);
  ctx.fillStyle = '#14173a';
  ctx.font = font(800, 40);
  ctx.fillText('TOTAL', PAD, y + 90);
  const total = formatPrice(order.total);
  ctx.font = font(800, 46);
  ctx.fillStyle = brand;
  ctx.fillText(total, W - PAD - ctx.measureText(total).width, y + 92);

  ctx.fillStyle = '#565c7e';
  ctx.font = font(500, 24);
  ctx.fillText('Paiement et retrait en boutique', PAD, y + 172);

  if (noteLines.length) {
    const top = y + 215;
    ctx.fillStyle = '#fff6e5';
    roundRect(ctx, PAD, top, W - PAD * 2, noteH - 25, 18);
    ctx.fill();
    ctx.fillStyle = '#8a5a00';
    ctx.font = font(700, 26);
    ctx.fillText('NOTE DU CLIENT', PAD + 20, top + 44);
    ctx.fillStyle = '#14173a';
    ctx.font = font(500, 28);
    noteLines.forEach((line, k) => ctx.fillText(line, PAD + 20, top + 88 + k * 38));
  }

  const blob = await canvasToJpeg(canvas);
  return new File([blob], `commande-${order.id}.jpg`, { type: 'image/jpeg' });
}
