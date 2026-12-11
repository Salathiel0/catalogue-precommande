// Données initiales : compte admin, infos boutique par défaut, (optionnel) données de démo
// Lancer avec : npm run db:seed   (idempotent : peut être relancé sans doublons)
//
// Les comptes ADMIN sont créés ICI, dans le code : il n'existe aucune inscription admin sur le site.
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
require('dotenv').config({ quiet: true });

const prisma = new PrismaClient();

const ADMIN_PHONE = (process.env.ADMIN_PHONE || '000000000').replace(/\D/g, '');
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const SEED_DEMO = process.env.SEED_DEMO !== 'false';
// Clients, articles et commandes de test (mot de passe des clients : test1234). Activé par défaut ; SEED_TEST_DATA=false pour l'éviter.
const SEED_TEST_DATA = process.env.SEED_TEST_DATA !== 'false';
const { seedTestData } = require('./test-data');

const DEMO_CATEGORIES = ['Chaussures', 'Sacs', 'Montres', 'Audio', 'Vêtements', 'Accessoires'];
const DEMO_ARTICLES = [
  { name: 'Sneakers Urban Flow', description: 'Baskets confortables, semelle amortissante, idéales pour la ville.', price: 25000, state: 'EN_STOCK', stock: 12, category: 'Chaussures' },
  { name: 'Sac à dos Voyager', description: 'Sac 25 L résistant à l’eau avec compartiment pour ordinateur portable.', price: 18500, state: 'EN_STOCK', stock: 8, category: 'Sacs' },
  { name: 'Montre Classic Gold', description: 'Montre élégante, bracelet acier, étanche 30 m.', price: 32000, state: 'EN_STOCK', stock: 5, category: 'Montres' },
  { name: 'Casque Bluetooth Pulse', description: 'Casque sans fil, 30 h d’autonomie, réduction de bruit.', price: 21000, state: 'A_ACHE', stock: 3, category: 'Audio' },
  { name: 'Robe fleurie Élégance', description: 'Robe légère à fleurs, coupe moderne, plusieurs tailles disponibles.', price: 15000, state: 'EN_STOCK', stock: 0, category: 'Vêtements' },
  { name: 'Lunettes de soleil Pop', description: 'Verres teintés, protection UV400, monture jaune légère.', price: 9500, state: 'A_ACHE', stock: 10, category: 'Accessoires' },
];

async function main() {
  // 1. Admin (le mot de passe n'est JAMAIS écrasé si le compte existe déjà)
  const admin = await prisma.user.findUnique({ where: { phone: ADMIN_PHONE } });
  if (!admin) {
    await prisma.user.create({
      data: { phone: ADMIN_PHONE, firstName: 'Admin', lastName: '', password: await bcrypt.hash(ADMIN_PASSWORD, 10), role: 'ADMIN' },
    });
    console.log(`👤 Admin créé : ${ADMIN_PHONE} / ${ADMIN_PASSWORD}  (à modifier dès la première connexion)`);
  } else {
    console.log('👤 Admin déjà présent : inchangé.');
  }

  // 1 bis. Admins supplémentaires. Seule l'empreinte bcrypt du mot de passe est écrite ici, jamais le mot de passe.
  // Créés une seule fois : un mot de passe changé ensuite sur le site n'est pas écrasé.
  const EXTRA_ADMINS = [
    { phone: '0102030405', firstName: 'Salathiel', lastName: '', passwordHash: '$2b$10$tkAOsrhGH4S3tAvt0s9VKumJ.lNXiNIdn0KUE0GlnKnnpgtQHsloi' },
  ];
  for (const a of EXTRA_ADMINS) {
    if (!(await prisma.user.findUnique({ where: { phone: a.phone } }))) {
      await prisma.user.create({
        data: { phone: a.phone, firstName: a.firstName, lastName: a.lastName, password: a.passwordHash, role: 'ADMIN' },
      });
      console.log(`👤 Admin supplémentaire créé : ${a.phone}`);
    }
  }

  // 2. Infos boutique par défaut (position par défaut : Abidjan, à ajuster dans « Ma boutique »)
  await prisma.shopInfo.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      name: 'Ma boutique',
      description: 'Précommandez vos articles en ligne et venez les récupérer en boutique.',
      about: 'Bienvenue dans notre boutique. Nous sélectionnons des articles de qualité que vous pouvez précommander en ligne, puis retirer en boutique à l’heure qui vous convient.',
      sector: 'Commerce de détail',
      city: 'Abidjan',
      latitude: 5.3599517,
      longitude: -4.0082563,
      hours: 'Lundi - Samedi : 8h - 19h',
      openTime: '08:00',
      closeTime: '19:00',
    },
  });
  console.log('🏪 Infos boutique prêtes.');

  // 3. Démo : un client de test, des catégories et quelques articles (seulement si les tables sont vides)
  if (SEED_DEMO) {
    const clientPhone = '2250700000000';
    if (!(await prisma.user.findUnique({ where: { phone: clientPhone } }))) {
      await prisma.user.create({
        data: { phone: clientPhone, firstName: 'Awa', lastName: 'Koné', password: await bcrypt.hash('client123', 10), role: 'CLIENT' },
      });
      console.log(`🧪 Client de test : ${clientPhone} / client123`);
    }
    if ((await prisma.category.count()) === 0) {
      await prisma.category.createMany({ data: DEMO_CATEGORIES.map((name) => ({ name })) });
      console.log(`🗂️  ${DEMO_CATEGORIES.length} catégories de démonstration ajoutées.`);
    }
    if ((await prisma.article.count()) === 0) {
      const categories = await prisma.category.findMany();
      const idOf = (name) => categories.find((c) => c.name === name)?.id ?? null;
      await prisma.article.createMany({
        data: DEMO_ARTICLES.map(({ category, ...a }) => ({
          ...a,
          categoryId: idOf(category),
        })),
      });
      console.log(`📦 ${DEMO_ARTICLES.length} articles de démonstration ajoutés (sans photo).`);
    }
  }

  // 4. Données de test complètes (clients, catégories, articles, commandes) : voir prisma/test-data.js
  if (SEED_TEST_DATA) await seedTestData(prisma);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
