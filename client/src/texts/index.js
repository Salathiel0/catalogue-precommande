// Textes de l'interface, écrits en français (fr.json).
// La traduction dans les autres langues est faite par Google Traduction sur la page entière
// (voir components/LanguageSwitcher.jsx et lib/googleTranslate.js).
import fr from './fr.json';

const plural = new Intl.PluralRules('fr-FR');

const lookup = (key) => key.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), fr);

// exists('errors.stock_empty') → true si le texte existe
export const exists = (key) => typeof lookup(key) === 'string' || typeof lookup(`${key}_one`) === 'string';

// t('cart.added', { name }) → texte avec {{name}} remplacé ; { count } choisit la forme _one / _other
export function t(key, params = {}) {
  let value;
  if (typeof params.count === 'number') value = lookup(`${key}_${plural.select(params.count)}`) ?? lookup(`${key}_other`);
  if (typeof value !== 'string') value = lookup(key);
  if (typeof value !== 'string') return key;
  return value.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => (params[k] !== undefined && params[k] !== null ? String(params[k]) : ''));
}
