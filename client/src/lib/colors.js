// Couleurs du site choisies par l'admin : calcule des variantes toujours LISIBLES
// (texte blanc ou noir selon la couleur, éclaircie/assombrie en mode sombre/clair si besoin).
export const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v || '');

const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb) => '#' + rgb.map((c) => Math.round(Math.max(0, Math.min(255, c))).toString(16).padStart(2, '0')).join('');
const lin = (c) => {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

export const luminance = (hex) => {
  const [r, g, b] = toRgb(hex).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
// Rapport de contraste WCAG (1 = identique, 21 = noir sur blanc)
export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
export const mix = (a, b, t) => {
  const [ra, rb] = [toRgb(a), toRgb(b)];
  return toHex(ra.map((c, i) => c + (rb[i] - c) * t));
};
// Texte lisible (blanc ou presque noir) sur un fond donné
export const readableOn = (bg) => (contrast(bg, '#ffffff') >= contrast(bg, '#0a0a0a') ? '#ffffff' : '#0a0a0a');
// Rapproche `hex` de `toward` jusqu'à obtenir le contraste minimal avec `against`
export const ensureContrast = (hex, against, min, toward) => {
  let c = hex;
  for (let i = 0; i < 24 && contrast(c, against) < min; i++) c = mix(c, toward, 0.1);
  return c;
};

const MANAGED = ['--brand', '--on-brand', '--hero-1', '--hero-2', '--hero-3', '--btn', '--on-btn', '--btn-2', '--on-btn-2', '--hero-btn', '--on-hero-btn'];

// Variables CSS à appliquer pour un couple { primary, button } et un mode (clair / sombre)
export function computeThemeVars({ primary, button } = {}, theme = 'light') {
  const dark = theme === 'dark';
  const vars = {};

  if (isHex(primary)) {
    // Couleur du site utilisée pour le TEXTE (liens, prix…) : doit rester lisible sur le fond de la page
    const brand = ensureContrast(primary, dark ? '#0c0c0e' : '#ffffff', 4.5, dark ? '#ffffff' : '#000000');
    vars['--brand'] = brand;
    vars['--on-brand'] = readableOn(brand);
    // Bandeau d'accueil : toujours sombre avec texte blanc
    const hero = ensureContrast(primary, '#ffffff', 4.5, '#000000');
    vars['--hero-1'] = mix(hero, '#000000', 0.45);
    vars['--hero-2'] = hero;
    vars['--hero-3'] = mix(hero, '#ffffff', 0.16);
  }

  const heroBase = vars['--hero-2'] || '#2b2f8f';
  const baseButton = isHex(button) ? button : '#ff9f43'; // bouton d'appel à l'action d'origine : mangue
  if (isHex(button)) {
    vars['--btn'] = button;
    vars['--on-btn'] = readableOn(button);
    vars['--btn-2'] = button; // tous les boutons suivent la couleur choisie
    vars['--on-btn-2'] = readableOn(button);
  }
  // Sur le bandeau d'accueil, un bouton trop proche du fond devient blanc pour rester visible
  if (isHex(button) || isHex(primary)) {
    const heroBtn = contrast(baseButton, heroBase) >= 2.2 ? baseButton : '#ffffff';
    vars['--hero-btn'] = heroBtn;
    vars['--on-hero-btn'] = readableOn(heroBtn);
  }
  return vars;
}

export function applyThemeVars(colors, theme) {
  const style = document.documentElement.style;
  MANAGED.forEach((k) => style.removeProperty(k)); // on repart des couleurs d'origine
  Object.entries(computeThemeVars(colors, theme)).forEach(([k, v]) => style.setProperty(k, v));
}

export const COLORS_CACHE_KEY = 'catalogue_colors';
export const readCachedColors = () => {
  try {
    return JSON.parse(localStorage.getItem(COLORS_CACHE_KEY)) || {};
  } catch {
    return {};
  }
};
