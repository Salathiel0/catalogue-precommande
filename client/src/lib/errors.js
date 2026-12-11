// Messages d'erreur : le serveur envoie un CODE (ex. « phone_taken »), l'interface affiche le texte français correspondant
// (traduit ensuite à l'écran par Google Traduction si le visiteur a choisi une autre langue).
import { exists, t } from '../texts';

export const codeText = (code, params) => (code && exists(`errors.${code}`) ? t(`errors.${code}`, params || {}) : t('errors.generic'));

// Texte d'une erreur d'API (repli : message français du serveur, puis message générique)
export function errorText(err) {
  if (err?.code && exists(`errors.${err.code}`)) return t(`errors.${err.code}`, err.params || {});
  return err?.message || t('errors.generic');
}

// Erreurs par champ renvoyées par le serveur : { champ: texte }
export const fieldErrors = (err) => Object.fromEntries((err?.errors || []).filter((e) => e.field).map((e) => [e.field, codeText(e.code, e.params)]));
