// Point d'entrée : démarre le serveur HTTP
const bcrypt = require('bcryptjs');
const app = require('./app');
const config = require('./config');
const prisma = require('./prisma');
const { startReminders } = require('./utils/reminders');

// Comptes dont le mot de passe est public (écrits dans le code et la documentation)
const KNOWN_ACCOUNTS = [
  { label: 'administrateur', where: { role: 'ADMIN' }, password: 'admin123' },
  { label: 'client de démonstration', where: { phone: '2250700000000' }, password: 'client123' },
];

// Vérification de sécurité au démarrage.
// En production : le serveur refuse de démarrer tant qu'un de ces comptes existe avec son mot de passe connu.
// En développement : simple avertissement (les comptes de démo servent aux tests).
async function checkKnownPasswords() {
  const problems = [];
  for (const acc of KNOWN_ACCOUNTS) {
    const users = await prisma.user.findMany({ where: acc.where, select: { phone: true, password: true } });
    for (const u of users) {
      if (await bcrypt.compare(acc.password, u.password)) problems.push(`compte ${acc.label} ${u.phone} avec le mot de passe « ${acc.password} »`);
    }
  }
  if (!problems.length) return;
  const text = `Mots de passe connus de tous :\n  - ${problems.join('\n  - ')}`;
  if (config.isProd) {
    throw new Error(`${text}\nChangez-les (page « Mon compte ») ou repartez d'une base neuve avec SEED_DEMO=false avant la mise en ligne.`);
  }
  console.warn(`⚠️  ${text}\n   OK pour les tests, à changer avant la mise en ligne.`);
}

let server;
checkKnownPasswords()
  .then(() => {
    server = app.listen(config.port, () => {
      console.log(`✅ API démarrée sur http://localhost:${config.port}`);
    });
    startReminders(); // rappels de retrait envoyés aux clients
  })
  .catch(async (err) => {
    console.error(`❌ Démarrage refusé : ${err.message}`);
    await prisma.$disconnect();
    process.exit(1);
  });

// Arrêt propre (Ctrl+C, redémarrage)
const shutdown = async () => {
  server?.close();
  await prisma.$disconnect();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
