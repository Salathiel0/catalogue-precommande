// Traduction de la page entière par Google Traduction (widget « Google Website Translator »).
// Le site est écrit en français ; Google traduit à l'écran tout le texte visible (interface ET contenu saisi par l'admin).
// Pour empêcher la traduction d'un élément (nom de la boutique, prix…), lui mettre translate="no" ou la classe « notranslate ».
//
// Le choix est mémorisé par Google dans le cookie « googtrans » (valeur « /fr/en ») : la page est retraduite à chaque visite.

export const SOURCE_LANGUAGE = 'fr';

// Langues proposées dans le sélecteur. Pour en ajouter une : ajouter une ligne avec son code Google
// (liste : https://cloud.google.com/translate/docs/languages) et, si besoin, son drapeau dans LanguageSwitcher.jsx.
export const LANGUAGES = [
  { code: 'fr', label: 'Français', short: 'FR' },
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'es', label: 'Español', short: 'ES' },
  { code: 'zh-CN', label: '中文', short: '中文' },
];

const PREF_KEY = 'catalogue_lang'; // choix explicite du visiteur
const COOKIE = 'googtrans';
const SCRIPT_URL = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';

const readPref = () => {
  try {
    return localStorage.getItem(PREF_KEY);
  } catch {
    return null;
  }
};
const writePref = (code) => {
  try {
    localStorage.setItem(PREF_KEY, code);
  } catch {
    /* navigation privée : sans importance, le cookie suffit */
  }
};

// Le cookie est posé sans domaine ET sur le domaine parent, comme le fait Google (sinon il n'est pas toujours relu)
const cookieDomains = () => {
  const host = window.location.hostname;
  return host.includes('.') && !/^[\d.]+$/.test(host) ? ['', `; domain=${host}`, `; domain=.${host}`] : [''];
};
const setCookie = (value) => {
  for (const d of cookieDomains()) document.cookie = `${COOKIE}=${value}; path=/; max-age=31536000; SameSite=Lax${d}`;
};
const clearCookie = () => {
  for (const d of cookieDomains()) document.cookie = `${COOKIE}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT${d}`;
};

// Langue affichée actuellement (« fr » si la page n'est pas traduite)
export function currentLanguage() {
  const match = document.cookie.match(/(?:^|;\s*)googtrans=\/[^/;]*\/([^;]+)/);
  const code = match ? decodeURIComponent(match[1]) : SOURCE_LANGUAGE;
  return LANGUAGES.some((l) => l.code === code) ? code : SOURCE_LANGUAGE;
}

// Première visite : on traduit d'office dans la langue du navigateur si elle est proposée
function applyBrowserLanguage() {
  if (readPref() || document.cookie.includes(`${COOKIE}=`)) return;
  const wanted = (navigator.languages || [navigator.language]).filter(Boolean).map((l) => l.toLowerCase());
  for (const lang of wanted) {
    if (lang.startsWith(SOURCE_LANGUAGE)) return;
    const found = LANGUAGES.find((l) => l.code.toLowerCase() === lang || l.code.toLowerCase().split('-')[0] === lang.split('-')[0]);
    if (found) return setCookie(`/${SOURCE_LANGUAGE}/${found.code}`);
  }
}

// Google remplace les textes de la page par ses propres balises <font> : React ne retrouve alors plus certains nœuds
// et plante (« Failed to execute 'removeChild' on 'Node' »). On rend ces deux opérations tolérantes.
function protectReactFromTranslation() {
  if (typeof Node !== 'function' || Node.prototype.__gtPatched) return;
  const { removeChild, insertBefore } = Node.prototype;
  Node.prototype.removeChild = function patchedRemoveChild(child) {
    if (child.parentNode !== this) return child;
    return removeChild.call(this, child);
  };
  Node.prototype.insertBefore = function patchedInsertBefore(node, ref) {
    if (ref && ref.parentNode !== this) return node;
    return insertBefore.call(this, node, ref);
  };
  Node.prototype.__gtPatched = true;
}

let loading = null;
// Charge le widget Google (une seule fois). Le widget lui-même reste caché : c'est notre sélecteur qui le pilote.
export function loadGoogleTranslate() {
  if (loading) return loading;
  protectReactFromTranslation();
  applyBrowserLanguage();
  loading = new Promise((resolve, reject) => {
    window.googleTranslateElementInit = () => {
      new window.google.translate.TranslateElement(
        { pageLanguage: SOURCE_LANGUAGE, includedLanguages: LANGUAGES.map((l) => l.code).join(','), autoDisplay: false },
        'google_translate_element'
      );
      resolve();
    };
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onerror = () => {
      loading = null; // hors ligne ou bloqué : on pourra réessayer
      reject(new Error('Google Traduction indisponible'));
    };
    document.body.appendChild(script);
  });
  return loading;
}

// Attend la liste déroulante cachée créée par Google (quelques secondes au plus)
const waitForCombo = (timeout = 5000) =>
  new Promise((resolve) => {
    const start = Date.now();
    const tick = () => {
      const combo = document.querySelector('select.goog-te-combo');
      if (combo && combo.options.length > 1) return resolve(combo);
      if (Date.now() - start > timeout) return resolve(null);
      setTimeout(tick, 100);
    };
    tick();
  });

// Change la langue de la page. Retourne false si Google Traduction n'a pas pu être joint.
export async function setLanguage(code) {
  writePref(code);
  if (code === SOURCE_LANGUAGE) {
    const wasTranslated = currentLanguage() !== SOURCE_LANGUAGE;
    clearCookie();
    if (wasTranslated) window.location.reload(); // seule façon fiable de revenir au texte d'origine
    return true;
  }
  setCookie(`/${SOURCE_LANGUAGE}/${code}`);
  try {
    await loadGoogleTranslate();
  } catch {
    return false;
  }
  const combo = await waitForCombo();
  if (!combo) {
    window.location.reload(); // le cookie est posé : Google traduira au rechargement
    return true;
  }
  combo.value = code;
  combo.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}
