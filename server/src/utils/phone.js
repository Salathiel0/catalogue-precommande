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

// Numéro lisible : « +225 07 01 01 01 01 ». Indicatifs à 3 chiffres (Afrique…) reconnus ; sinon « +chiffres ».
const formatIntlPhone = (value) => {
  const d = digitsOf(value);
  if (!d) return '';
  const cc = /^(2[1-9]\d|3[5-8]\d|42\d|50\d|59\d|67\d|68\d|69\d|85\d|88\d|96\d|97\d|99\d)/.exec(d)?.[0] || (/^(33|32|41|44|49|39|34|1|7)/.exec(d)?.[0] ?? '');
  if (!cc) return `+${d}`;
  const rest = d.slice(cc.length);
  const head = rest.length % 2 ? `${rest[0]} ` : ''; // nombre impair de chiffres : le premier seul (+33 6 12 34 56 78)
  return `+${cc} ${head}${rest.slice(head ? 1 : 0).replace(/(\d{2})(?=\d)/g, '$1 ')}`.trim();
};

module.exports = { formatIntlPhone, digitsOf, toInternationalDigits, phoneCandidates, looksLikePhone, normalizePhone: digitsOf };
