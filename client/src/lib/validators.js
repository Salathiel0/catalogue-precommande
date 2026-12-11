// Règles de saisie, identiques à celles du serveur. Elles renvoient un CODE d'erreur (traduit par l'interface), ou null si tout va bien.
export const digitsOf = (value) => String(value ?? '').replace(/\D/g, '');

// Numéro international : « +225 07 00 00 00 00 » ou « 00225… ». Un numéro local (« 07… ») est refusé.
export function validatePhone(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return 'phone_required';
  if (/^0(?!0)/.test(raw.replace(/[^\d+]/g, ''))) return 'phone_needs_country_code';
  const digits = raw.startsWith('00') ? digitsOf(raw).slice(2) : digitsOf(raw);
  if (digits.length < 8 || digits.length > 15 || digits[0] === '0') return 'phone_invalid';
  return null;
}

// Mot de passe : 8 caractères minimum, au moins une lettre et un chiffre
export function validatePassword(password) {
  if (!password) return 'password_required';
  if (password.length < 8) return 'password_short';
  if (!(/\p{L}/u.test(password) && /\d/.test(password))) return 'password_weak';
  return null;
}

// Indicateur de force : level 0 à 4 (0 = champ vide)
export function passwordStrength(password) {
  if (!password) return { level: 0, key: null };
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/\p{Ll}/u.test(password) && /\p{Lu}/u.test(password)) score++;
  if (/\p{L}/u.test(password) && /\d/.test(password)) score++;
  if (/[^\p{L}\d]/u.test(password)) score++;
  if (password.length < 8) score = Math.min(score, 1);
  const level = score <= 1 ? 1 : score === 2 ? 2 : score === 3 ? 3 : 4;
  return { level, key: ['weak', 'fair', 'good', 'strong'][level - 1] };
}

export const isEmail = (value) => /^\S+@\S+\.\S+$/.test(value);
