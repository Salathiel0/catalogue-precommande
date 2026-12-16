// Textes écrits par le SERVEUR : message WhatsApp de commande et reçu public (en français).
// Le site, lui, est traduit à l'écran par Google Traduction (voir client/src/lib/googleTranslate.js).
const T = {
  orderTitle: 'Nouvelle commande n° {id}', waiting: 'EN ATTENTE DE CONFIRMATION', seeOrder: 'Bon de commande en image (photos, prix, total) :',
  client: 'Client', whatsapp: 'WhatsApp', orderedAt: 'Commandée le', pickup: 'Retrait en boutique', address: 'Adresse',
  items: 'Articles ({n})', unitPrice: 'Prix unitaire', quantity: 'Quantité', subtotal: 'Sous-total', total: 'TOTAL',
  payment: 'Paiement et retrait en boutique', thanks: 'Merci de confirmer ma commande. Je reste en attente de votre confirmation.',
  receiptTitle: 'Commande n° {id}', receiptFor: 'Commande de {name}', waitingNotice: 'Cette commande est en attente de confirmation par la boutique.',
  status: { EN_ATTENTE: 'En attente', CONFIRMEE: 'Confirmée', PRETE: 'Prête en boutique', RECUPEREE: 'Récupérée', ANNULEE: 'Annulée' },
  ogDescription: '{n} article(s) · {total} · retrait {pickup}',
};

const LOCALE = 'fr-FR';
const fill = (s, params = {}) => String(s).replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined ? params[k] : `{${k}}`));

module.exports = { T, fill, LOCALE };
