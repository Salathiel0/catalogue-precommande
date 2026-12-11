// Retrait en boutique : créneaux horaires et limites de date
const pad = (n) => String(n).padStart(2, '0');
const toMinutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

export const MIN_LEAD_MINUTES = 30; // le retrait doit être au moins 30 minutes dans le futur
export const MAX_DAYS = 60;

export const dateToStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => dateToStr(new Date());
export const maxDateStr = () => dateToStr(new Date(Date.now() + MAX_DAYS * 86400000));

// Créneaux de 30 minutes entre l'ouverture et la fermeture de la boutique (ex. 08:00, 08:30 … 19:00)
export function timeSlots(open = '08:00', close = '19:00', step = 30) {
  const slots = [];
  for (let m = toMinutes(open); m <= toMinutes(close); m += step) slots.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
  return slots;
}

// Un créneau d'aujourd'hui trop proche (ou déjà passé) n'est pas proposé
export function slotIsPast(dateStr, slot) {
  if (dateStr !== todayStr()) return false;
  const now = new Date();
  return toMinutes(slot) < now.getHours() * 60 + now.getMinutes() + MIN_LEAD_MINUTES;
}
