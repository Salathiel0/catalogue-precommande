// Schémas de validation (zod) pour toutes les entrées de l'API.
// Les messages d'erreur sont des CODES (voir messages.js) que l'interface traduit.
const { z } = require('zod');
const { digitsOf, toInternationalDigits } = require('./utils/phone');

const ARTICLE_STATES = ['EN_STOCK', 'A_ACHE'];
const ORDER_STATUSES = ['EN_ATTENTE', 'CONFIRMEE', 'PRETE', 'RECUPEREE', 'ANNULEE'];

// ---------- Briques réutilisables ----------
// Numéro international à l'inscription : « +225 07 00 00 00 00 » ou « 00225… ». Un numéro local (« 07… ») est refusé.
const intlPhone = z
  .string({ error: 'phone_required' })
  .trim()
  .min(1, 'phone_required')
  .refine((v) => !/^0(?!0)/.test(v.replace(/[^\d+]/g, '')), 'phone_needs_country_code')
  .refine((v) => {
    const d = toInternationalDigits(v);
    return d.length >= 8 && d.length <= 15 && d[0] !== '0';
  }, 'phone_invalid')
  .transform(toInternationalDigits);

// À la connexion on accepte toute saisie : le contrôleur cherche le compte avec les écritures possibles
const loginPhone = z.string({ error: 'phone_required' }).trim().min(1, 'phone_required');

// Mot de passe : 8 caractères minimum, au moins une lettre et un chiffre
const strongPassword = z
  .string({ error: 'password_required' })
  .min(8, 'password_short')
  .max(100, 'password_long')
  .refine((v) => /\p{L}/u.test(v) && /\d/.test(v), 'password_weak');

const personName = (requiredCode) => z.string({ error: requiredCode }).trim().min(1, requiredCode).max(60, 'name_too_long');

// Identifiant optionnel (formulaires multipart : '' = aucune valeur)
const optionalId = z.preprocess(
  (v) => (v === '' || v === undefined || v === 'null' ? null : v),
  z.union([z.null(), z.coerce.number({ error: 'id_invalid' }).int('id_invalid').positive('id_invalid')])
);

// ---------- Auth ----------
const registerSchema = z
  .object({
    lastName: personName('last_name_required'),
    firstName: personName('first_name_required'),
    phone: intlPhone,
    password: strongPassword,
    confirmPassword: z.string({ error: 'confirm_required' }),
  })
  .refine((d) => d.password === d.confirmPassword, { message: 'password_mismatch', path: ['confirmPassword'] });

const loginSchema = z.object({
  phone: loginPhone,
  password: z.string({ error: 'password_required' }).min(1, 'password_required'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string({ error: 'password_required' }).min(1, 'password_required'),
  newPassword: strongPassword,
});

// ---------- Articles ----------
// Les formulaires arrivent en multipart : tout est texte, d'où z.coerce
const articleBody = z.object({
  name: z.string({ error: 'article_name_required' }).trim().min(1, 'article_name_required').max(120, 'name_too_long'),
  description: z.string({ error: 'description_required' }).trim().min(1, 'description_required').max(2000, 'description_too_long'),
  price: z.coerce.number({ error: 'price_invalid' }).positive('price_positive').max(1e9, 'price_invalid'),
  state: z.enum(ARTICLE_STATES, { error: 'state_invalid' }),
  stock: z.coerce.number({ error: 'stock_invalid' }).int('stock_integer').min(0, 'stock_negative').max(1e6, 'stock_invalid'),
  categoryId: optionalId,
});
const articleCreateSchema = articleBody;
const articleUpdateSchema = articleBody; // PUT : tous les champs requis

const articleQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  state: z.enum(ARTICLE_STATES, { error: 'state_invalid' }).optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  sort: z.enum(['recent', 'price_asc', 'price_desc', 'name_asc', 'name_desc'], { error: 'sort_invalid' }).default('recent'),
  exclude: z.coerce.number().int().optional(), // exclure un article (articles similaires)
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

// ---------- Catégories ----------
const categorySchema = z.object({
  name: z.string({ error: 'category_name_required' }).trim().min(1, 'category_name_required').max(60, 'name_too_long'),
});

// ---------- Commandes ----------
const orderCreateSchema = z.object({
  items: z
    .array(
      z.object({
        articleId: z.coerce.number({ error: 'id_invalid' }).int('id_invalid').positive('id_invalid'),
        quantity: z.coerce.number({ error: 'quantity_min' }).int('quantity_min').min(1, 'quantity_min').max(999, 'quantity_min'),
      }),
      { error: 'items_empty' }
    )
    .min(1, 'items_empty')
    .max(50, 'items_too_many'),
  // Retrait en boutique : obligatoire (la règle « futur / heures d'ouverture » est vérifiée dans le contrôleur)
  pickupDate: z.string({ error: 'pickup_required' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'pickup_required'),
  pickupTime: z.string({ error: 'pickup_required' }).regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'pickup_required'),
  // Note facultative du client pour la boutique (vide = aucune)
  note: z.string().trim().max(500, 'note_too_long').optional().transform((v) => v || null),
});

const orderStatusSchema = z.object({ status: z.enum(ORDER_STATUSES, { error: 'status_invalid' }) });

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date_format');
const orderQuerySchema = z.object({
  status: z.enum(ORDER_STATUSES, { error: 'status_invalid' }).optional(),
  client: z.string().trim().max(40).optional(), // numéro de téléphone ou nom du client
  from: dateOnly.optional(),
  to: dateOnly.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// ---------- Clients ----------
const clientQuerySchema = z.object({
  search: z.string().trim().max(40).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// ---------- Notifications ----------
const notificationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  before: z.coerce.number().int().positive().optional(),
  unread: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
});
// Abonnement d'un appareil aux notifications système (format standard du navigateur)
const pushEndpoint = z.string().trim().url().max(1000).refine((u) => u.startsWith('https://'), 'push_invalid');
const pushSubscribeSchema = z.object({
  endpoint: pushEndpoint,
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(4).max(100) }),
});
const pushUnsubscribeSchema = z.object({ endpoint: pushEndpoint });

// ---------- Boutique ----------
// Couleur au format #rrggbb, ou vide pour revenir aux couleurs d'origine
const hexColor = z
  .string()
  .trim()
  .optional()
  .default('')
  .refine((v) => v === '' || /^#[0-9a-fA-F]{6}$/.test(v), 'color_invalid')
  .transform((v) => v.toLowerCase());
const text = (max) => z.string().trim().max(max, 'name_too_long').optional().default('');
const boolString = z.enum(['true', 'false']).optional().transform((v) => v === 'true');
const hhmm = (fallback) => z.string().trim().optional().default(fallback).refine((v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v), 'time_invalid');
// Coordonnée : '' = non renseignée
const coordinate = (min, max, code) =>
  z.preprocess(
    (v) => (v === '' || v === undefined || v === null ? null : v),
    z.union([z.null(), z.coerce.number({ error: code }).min(min, code).max(max, code)])
  );

const shopInfoSchema = z
  .object({
    name: z.string({ error: 'shop_name_required' }).trim().min(1, 'shop_name_required').max(120, 'name_too_long'),
    description: text(2000),
    about: text(4000),
    sector: text(120),
    address: text(200),
    city: text(100),
    latitude: coordinate(-90, 90, 'lat_invalid'),
    longitude: coordinate(-180, 180, 'lng_invalid'),
    specialties: text(500),
    whatsapp: z
      .string()
      .optional()
      .default('')
      .transform(digitsOf)
      .refine((v) => v === '' || (v.length >= 8 && v.length <= 15), 'whatsapp_invalid'),
    phone: text(30),
    email: z
      .string()
      .trim()
      .optional()
      .default('')
      .refine((v) => v === '' || z.email().safeParse(v).success, 'email_invalid'),
    hours: text(500),
    openTime: hhmm('08:00'),
    closeTime: hhmm('19:00'),
    primaryColor: hexColor,
    buttonColor: hexColor,
    removeLogo: boolString,
    removeBanner: boolString,
  })
  .refine((d) => d.openTime < d.closeTime, { message: 'hours_order', path: ['closeTime'] });

const idParamSchema = z.object({
  id: z.coerce.number({ error: 'id_invalid' }).int('id_invalid').positive('id_invalid'),
});

module.exports = {
  ARTICLE_STATES,
  ORDER_STATUSES,
  registerSchema,
  loginSchema,
  changePasswordSchema,
  articleCreateSchema,
  articleUpdateSchema,
  articleQuerySchema,
  categorySchema,
  orderCreateSchema,
  orderStatusSchema,
  orderQuerySchema,
  clientQuerySchema,
  notificationQuerySchema,
  pushSubscribeSchema,
  pushUnsubscribeSchema,
  shopInfoSchema,
  idParamSchema,
};
