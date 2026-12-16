// Envoi automatique d'une commande au WhatsApp de la boutique par l'API WhatsApp Business (Cloud API de Meta).
//
// Le message est UNE image : le bon de commande (photos des articles, noms, prix, date de retrait, total),
// accompagnée d'une légende qui reprend tout le détail en texte.
//
// Deux modes :
//  - sans modèle : message image libre. WhatsApp ne l'accepte que si la boutique a écrit au numéro de l'API
//    dans les dernières 24 h (règle de Meta pour les messages envoyés par une entreprise) ;
//  - avec modèle (WHATSAPP_TEMPLATE) : modèle approuvé par Meta, en-tête image + 4 variables
//    ({{1}} n° de commande, {{2}} client, {{3}} retrait, {{4}} total). Fonctionne à tout moment.
const fs = require('fs/promises');
const path = require('path');
const config = require('../config');

const api = (p) => `https://graph.facebook.com/${config.whatsapp.apiVersion}/${config.whatsapp.phoneNumberId}${p}`;
const CAPTION_MAX = 1024; // limite de WhatsApp pour la légende d'une image

class WhatsappApiError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

async function call(p, body, isForm = false) {
  const res = await fetch(api(p), {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.whatsapp.token}`, ...(isForm ? {} : { 'Content-Type': 'application/json' }) },
    body: isForm ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    const e = data.error || {};
    throw new WhatsappApiError(e.error_data?.details || e.message || `HTTP ${res.status}`, e.code);
  }
  return data;
}

// Envoie l'image sur les serveurs de Meta : marche aussi quand le site n'est pas en ligne (localhost)
async function uploadImage(filePath, mime = 'image/jpeg') {
  const form = new FormData();
  form.append('messaging_product', 'whatsapp');
  form.append('type', mime);
  form.append('file', new Blob([await fs.readFile(filePath)], { type: mime }), path.basename(filePath));
  const { id } = await call('/media', form, true);
  return id;
}

const cut = (text, max) => (text.length <= max ? text : `${text.slice(0, max - 1)}…`);

// order : commande avec user et items ; caption : détail en texte ; summary : { id, client, pickup, total }
async function sendOrder({ to, imagePath, caption, summary }) {
  if (!config.whatsapp.enabled) throw new WhatsappApiError('API WhatsApp non configurée');
  const recipient = config.whatsapp.to || String(to || '').replace(/\D/g, '');
  if (!recipient) throw new WhatsappApiError('Numéro WhatsApp de la boutique non renseigné');

  const mediaId = await uploadImage(imagePath);
  const message = config.whatsapp.template
    ? {
        type: 'template',
        template: {
          name: config.whatsapp.template,
          language: { code: config.whatsapp.templateLang },
          components: [
            { type: 'header', parameters: [{ type: 'image', image: { id: mediaId } }] },
            { type: 'body', parameters: [summary.id, summary.client, summary.pickup, summary.total].map((v) => ({ type: 'text', text: cut(String(v || '—'), 200) })) },
          ],
        },
      }
    : { type: 'image', image: { id: mediaId, caption: cut(caption, CAPTION_MAX) } };

  const data = await call('/messages', { messaging_product: 'whatsapp', recipient_type: 'individual', to: recipient, ...message });
  return data.messages?.[0]?.id || null;
}

module.exports = { sendOrder, WhatsappApiError };
