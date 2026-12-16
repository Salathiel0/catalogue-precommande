// Notifications système (Web Push) : elles s'affichent sur le téléphone ou l'ordinateur comme celles d'une application,
// même quand le site est fermé. Standard du web, gratuit, sans compte chez un prestataire.
//
// Les clés de sécurité (VAPID) sont créées automatiquement au premier usage et gardées en base.
// On peut aussi les fixer dans .env (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY) pour qu'elles survivent à une base neuve.
const webpush = require('web-push');
const prisma = require('../prisma');
const config = require('../config');

let ready = null;

// Contact obligatoire pour les services de notification (Apple refuse « localhost ») : adresse https du site, sinon un e-mail
const subject = () => {
  if (process.env.VAPID_SUBJECT) return process.env.VAPID_SUBJECT;
  if (/^https:\/\//.test(config.publicUrl) && !/localhost|127\.0\.0\.1/.test(config.publicUrl)) return config.publicUrl;
  return 'mailto:notifications@boutique.example';
};

function init() {
  if (ready) return ready;
  ready = (async () => {
    let publicKey = process.env.VAPID_PUBLIC_KEY;
    let privateKey = process.env.VAPID_PRIVATE_KEY;
    if (!publicKey || !privateKey) {
      let row = await prisma.appSetting.findUnique({ where: { key: 'vapid' } });
      if (!row) {
        const keys = webpush.generateVAPIDKeys();
        // upsert sans mise à jour : si deux requêtes créent les clés en même temps, la première gagne
        await prisma.appSetting.upsert({ where: { key: 'vapid' }, create: { key: 'vapid', value: JSON.stringify(keys) }, update: {} });
        row = await prisma.appSetting.findUnique({ where: { key: 'vapid' } });
      }
      ({ publicKey, privateKey } = JSON.parse(row.value));
    }
    webpush.setVapidDetails(subject(), publicKey, privateKey);
    return { publicKey };
  })().catch((err) => {
    ready = null;
    throw err;
  });
  return ready;
}

const publicKey = async () => (await init()).publicKey;

// Envoie la notification aux appareils de la session ACTIVE du compte (une seule session par compte).
// Les abonnements expirés (appareil désinstallé, autorisation retirée) sont supprimés.
async function sendToUser(userId, payload) {
  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { sessionId: true } });
    if (!user?.sessionId) return 0;
    const subs = await prisma.pushSubscription.findMany({ where: { userId, sessionId: user.sessionId } });
    if (!subs.length) return 0;
    await init();
    const body = JSON.stringify(payload);
    const results = await Promise.all(
      subs.map((s) =>
        webpush
          .sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 24 * 3600, urgency: 'high' })
          .then(() => 1)
          .catch(async (err) => {
            if (err.statusCode === 404 || err.statusCode === 410) {
              await prisma.pushSubscription.deleteMany({ where: { id: s.id } });
            } else {
              console.error('Notification système non envoyée :', err.statusCode || '', err.body || err.message);
            }
            return 0;
          })
      )
    );
    return results.reduce((a, b) => a + b, 0);
  } catch (err) {
    console.error('Notification système non envoyée :', err.message);
    return 0;
  }
}

module.exports = { publicKey, sendToUser };
