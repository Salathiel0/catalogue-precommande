// Numéros de téléphone : on ne garde que les chiffres (indicatif inclus, sans + ni espaces)
const digitsOf = (value) => String(value ?? '').replace(/\D/g, '');

// Numéro international saisi à l'inscription : « +225 07 00 00 00 00 » ou « 00225… » -> « 2250700000000 »
const toInternationalDigits = (value) => {
  const raw = String(value ?? '').trim();
  const digits = digitsOf(raw);
  return raw.startsWith('00') ? digits.slice(2) : digits;
};

// À la connexion on tolère les deux écritures (avec ou sans « 00 » devant) pour retrouver le compte
const phoneCandidates = (value) => {
  const digits = digitsOf(value);
  const list = [digits];
  if (digits.startsWith('00')) list.push(digits.slice(2));
  return [...new Set(list)].filter(Boolean);
};

// Texte de recherche : numéro (chiffres) ou nom ?
const looksLikePhone = (value) => /^[\d\s+()-]+$/.test(String(value ?? '').trim()) && digitsOf(value).length >= 3;

module.exports = { digitsOf, toInternationalDigits, phoneCandidates, looksLikePhone, normalizePhone: digitsOf };
