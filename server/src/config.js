// Configuration centrale, lue depuis le fichier .env
const path = require('path');
require('dotenv').config({ quiet: true });

const isProd = process.env.NODE_ENV === 'production';
const DEFAULT_SECRET = 'dev-secret-a-changer';

const config = {
  isProd,
  port: Number(process.env.PORT) || 4000,
  jwtSecret: process.env.JWT_SECRET || DEFAULT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigins: (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  // Adresse publique du site (ex. https://ma-boutique.com) : sert à écrire les liens des photos dans le message WhatsApp.
  // Vide = déduite de la requête (adresse du site qui a envoyé la commande).
  publicUrl: (process.env.PUBLIC_URL || '').replace(/\/$/, ''),
  // Décalage horaire de la boutique par rapport à UTC, en minutes (Abidjan = 0). Sert à vérifier que le retrait est dans le futur.
  shopUtcOffsetMinutes: Number(process.env.SHOP_UTC_OFFSET_MINUTES) || 0,
  uploadDir: path.resolve(__dirname, '..', process.env.UPLOAD_DIR || 'uploads'),
  // Nombre de proxys devant le serveur (hébergeur, Nginx…). Sert à lire la vraie adresse IP du visiteur
  // (limites anti-abus) et le vrai protocole (https). 0 = serveur exposé directement (développement).
  // Par défaut : 1 en production (cas de presque tous les hébergeurs), 0 en développement.
  trustProxy: process.env.TRUST_PROXY !== undefined && process.env.TRUST_PROXY !== '' ? Number(process.env.TRUST_PROXY) || 0 : isProd ? 1 : 0,
  // API WhatsApp Business (Cloud API de Meta), optionnelle : si elle est configurée, chaque commande est envoyée
  // AUTOMATIQUEMENT au WhatsApp de la boutique, en une seule image (photos, noms, prix, retrait, total) avec le détail en légende.
  // Sans elle, le client envoie lui-même ce bon de commande depuis son téléphone. Voir le README.
  whatsapp: {
    token: process.env.WHATSAPP_TOKEN || '',
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
    apiVersion: process.env.WHATSAPP_API_VERSION || 'v23.0',
    to: (process.env.WHATSAPP_TO || '').replace(/\D/g, ''), // destinataire ; vide = numéro WhatsApp de « Ma boutique »
    template: process.env.WHATSAPP_TEMPLATE || '', // modèle approuvé (en-tête image) pour écrire hors de la fenêtre de 24 h
    templateLang: process.env.WHATSAPP_TEMPLATE_LANG || 'fr',
  },
};
config.whatsapp.enabled = Boolean(config.whatsapp.token && config.whatsapp.phoneNumberId);

// En production, la clé secrète doit être longue et ne pas être une valeur d'exemple :
// avec une clé connue, n'importe qui pourrait fabriquer un faux jeton administrateur.
const looksLikePlaceholder = (s) => s === DEFAULT_SECRET || s.length < 32 || /dev|change|remplace|secret|exemple|example/i.test(s);
if (isProd && looksLikePlaceholder(config.jwtSecret)) {
  throw new Error(
    'JWT_SECRET est absent, trop court ou ressemble à une valeur d’exemple. Générez-en un avec : ' +
      'node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"'
  );
}

module.exports = config;
