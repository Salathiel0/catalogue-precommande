// Formatage des prix, dates, numéros et noms (en français : Google Traduction traduit ensuite la page)
export const locale = () => 'fr-FR';
const clean = (s) => s.replace(/[\u202f\u00a0]/g, ' ');

export const formatNumber = (n) => clean(new Intl.NumberFormat(locale()).format(Math.round(n || 0)));
export const formatPrice = (n) => `${formatNumber(n)} FCFA`;

export const formatDate = (d) => new Date(d).toLocaleDateString(locale(), { day: '2-digit', month: 'short', year: 'numeric' });
export const formatDateTime = (d) =>
  new Date(d).toLocaleString(locale(), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// Retrait : l'heure est celle de la boutique, enregistrée telle quelle (on n'applique donc aucun fuseau)
export const formatPickup = (pickupAt) => {
  if (!pickupAt) return '';
  const d = new Date(pickupAt);
  const date = d.toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return `${date}, ${d.toISOString().slice(11, 16)}`;
};
export const formatPickupParts = (pickupAt) => {
  const d = new Date(pickupAt);
  return {
    date: d.toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }),
    time: d.toISOString().slice(11, 16),
  };
};

// « il y a 5 minutes », « hier »…
export const timeAgo = (date) => {
  const diff = (new Date(date).getTime() - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' });
  const units = [['day', 86400], ['hour', 3600], ['minute', 60]];
  for (const [unit, secs] of units) if (Math.abs(diff) >= secs) return rtf.format(Math.round(diff / secs), unit);
  return rtf.format(0, 'second');
};

export const formatPhone = (digits) => (digits ? `+${digits}` : '');
// « Awa Koné », ou le numéro si le compte n'a pas de nom (anciens comptes, admin)
export const displayName = (u) => `${u?.firstName || ''} ${u?.lastName || ''}`.trim() || formatPhone(u?.phone);
export const initialsOf = (u) => (`${(u?.firstName || '')[0] || ''}${(u?.lastName || '')[0] || ''}`.toUpperCase() || '#');

// Lien WhatsApp direct vers un numéro (chiffres uniquement)
export const whatsappLink = (phone, text) =>
  `https://wa.me/${String(phone || '').replace(/\D/g, '')}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

// Les libellés sont dans texts/fr.json (clés status.* et state.*) ; ici seulement les couleurs des pastilles
export const STATUS_TONE = { EN_ATTENTE: 'warn', CONFIRMEE: 'info', PRETE: 'accent', RECUPEREE: 'success', ANNULEE: 'danger' };
export const ORDER_STATUS_LIST = Object.keys(STATUS_TONE);
export const STATE_TONE = { EN_STOCK: 'success', A_ACHE: 'neutral' };
export const CLIENT_CANCELLABLE = ['EN_ATTENTE', 'CONFIRMEE']; // statuts où le client peut encore annuler
