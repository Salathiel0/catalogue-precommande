// Données de TEST : clients, catégories, articles et commandes (tous statuts), pour essayer le site.
// Activées par SEED_TEST_DATA=true (appelé depuis seed.js). Idempotent : rien n'est créé en double,
// et les commandes ne sont ajoutées que si la base n'en contient aucune.
// Mot de passe de tous les clients de test : test1234
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const CLIENT_PASSWORD = 'test1234';

const CLIENTS = [
  { phone: '2250701010101', firstName: 'Aya', lastName: 'Kouassi' },
  { phone: '2250502020202', firstName: 'Moussa', lastName: 'Traoré' },
  { phone: '2250103030303', firstName: 'Fatou', lastName: 'Diallo' },
  { phone: '2250704040404', firstName: 'Jean-Marc', lastName: 'Yao' },
  { phone: '2250505050505', firstName: 'Mariam', lastName: 'Coulibaly' },
  { phone: '2250106060606', firstName: 'Kevin', lastName: 'Bamba' },
];

const CATEGORIES = ['Chaussures', 'Sacs', 'Montres', 'Audio', 'Vêtements', 'Beauté'];

const ARTICLES = [
  { name: 'Sneakers Urban Flow', description: 'Baskets blanches confortables, semelle amortissante, idéales pour la ville.', price: 25000, stock: 12, category: 'Chaussures', image: 'sneakers-urban-flow' },
  { name: 'Sac à dos Voyager', description: 'Sac à dos 25 L résistant à l’eau, avec compartiment pour ordinateur portable.', price: 18500, stock: 8, category: 'Sacs', image: 'sac-a-dos' },
  { name: 'Montre Classic Gold', description: 'Montre élégante, bracelet acier doré, étanche 30 m.', price: 32000, stock: 5, category: 'Montres', image: 'montre-doree' },
  { name: 'Casque Bluetooth Pulse', description: 'Casque sans fil, 30 h d’autonomie, réduction de bruit.', price: 21000, stock: 3, category: 'Audio', state: 'A_ACHE', image: 'casque-audio' },
  { name: 'Robe fleurie Élégance', description: 'Robe légère à fleurs, coupe moderne, plusieurs tailles disponibles.', price: 15000, stock: 0, category: 'Vêtements', image: 'robe-fleurie' },
  { name: 'Parfum Oud Royal', description: 'Huile parfumée au oud, flacon de 12 ml, notes boisées et ambrées.', price: 22000, stock: 6, category: 'Beauté', image: 'parfum-oud' },
];

// Anciens noms d'articles de test ou de démo, renommés pour correspondre à leur photo
const RENAMED = {
  'Mocassins Business': 'Chaussures Cuir Business',
  'Sac à main Pagne': 'Sac de voyage en cuir',
  'Robe Wax Élégance': 'Robe fleurie Élégance',
  'Ensemble Bazin Brodé': 'Pagne tissé de Côte d’Ivoire',
  'Lunettes de soleil Aviator': 'Lunettes de soleil Pop',
};

// Photos libres de droits (CC0 / domaine public, via Openverse), servies par le site depuis client/public/demo
const imagePath = (slug) => `/demo/${slug}.jpg`;

// [client (index), jours avant aujourd'hui, statut, [[article, quantité], ...], retrait (jours après la commande), heure de retrait]
const ORDERS = [
  [0, 28, 'RECUPEREE', [['Sneakers Urban Flow', 1], ['Parfum Oud Royal', 1]], 2, '10:00'],
  [1, 25, 'RECUPEREE', [['Montre Classic Gold', 1]], 1, '15:30'],
  [2, 22, 'RECUPEREE', [['Robe fleurie Élégance', 2]], 3, '11:00'],
  [3, 20, 'ANNULEE', [['Casque Bluetooth Pulse', 1]], 2, '17:00'],
  [4, 17, 'RECUPEREE', [['Sac à dos Voyager', 1], ['Sneakers Urban Flow', 1]], 4, '09:30'],
  [5, 14, 'RECUPEREE', [['Casque Bluetooth Pulse', 1]], 1, '18:00'],
  [0, 12, 'RECUPEREE', [['Parfum Oud Royal', 1]], 2, '14:00'],
  [1, 10, 'ANNULEE', [['Montre Classic Gold', 1]], 3, '10:30'],
  [2, 8, 'RECUPEREE', [['Robe fleurie Élégance', 1], ['Parfum Oud Royal', 1]], 1, '16:00'],
  [3, 6, 'PRETE', [['Sneakers Urban Flow', 1]], 7, '12:00'],
  [4, 4, 'CONFIRMEE', [['Sac à dos Voyager', 1]], 6, '10:00'],
  [5, 3, 'PRETE', [['Montre Classic Gold', 1]], 4, '15:00'],
  [0, 2, 'CONFIRMEE', [['Sac à dos Voyager', 1], ['Parfum Oud Royal', 1]], 5, '11:30'],
  [1, 1, 'EN_ATTENTE', [['Sneakers Urban Flow', 2]], 3, '17:30'],
  [2, 1, 'EN_ATTENTE', [['Parfum Oud Royal', 1]], 2, '09:00'],
  [3, 0, 'EN_ATTENTE', [['Montre Classic Gold', 1], ['Sac à dos Voyager', 1]], 2, '14:30'],
  [5, 0, 'EN_ATTENTE', [['Sneakers Urban Flow', 1]], 1, '16:30'],
];

const DAY = 86400000;

async function seedTestData(prisma) {
  // Clients
  const hash = await bcrypt.hash(CLIENT_PASSWORD, 10);
  const clients = [];
  for (const c of CLIENTS) {
    const user =
      (await prisma.user.findUnique({ where: { phone: c.phone } })) ||
      (await prisma.user.create({ data: { ...c, password: hash, role: 'CLIENT', createdAt: new Date(Date.now() - 35 * DAY) } }));
    clients.push(user);
  }

  // Catégories
  for (const name of CATEGORIES) await prisma.category.upsert({ where: { name }, update: {}, create: { name } });
  const categories = await prisma.category.findMany();
  const categoryId = (name) => categories.find((c) => c.name === name)?.id ?? null;

  // Articles renommés : l'ancien article prend son nouveau nom (pas de doublon)
  for (const [oldName, newName] of Object.entries(RENAMED)) {
    const old = await prisma.article.findFirst({ where: { name: oldName } });
    if (old && !(await prisma.article.findFirst({ where: { name: newName } }))) {
      await prisma.article.update({ where: { id: old.id }, data: { name: newName } });
    }
  }

  // Articles : ajoutés s'ils n'existent pas ; un article existant sans photo reçoit la sienne (et sa description)
  for (const { category, image, ...a } of ARTICLES) {
    const existing = await prisma.article.findFirst({ where: { name: a.name } });
    if (!existing) {
      await prisma.article.create({ data: { state: 'EN_STOCK', ...a, image: imagePath(image), categoryId: categoryId(category) } });
    } else if (!existing.image) {
      await prisma.article.update({ where: { id: existing.id }, data: { image: imagePath(image), description: a.description, categoryId: existing.categoryId ?? categoryId(category) } });
    }
  }
  const articles = await prisma.article.findMany();
  const articleOf = (name) => articles.find((a) => a.name === name);

  // Commandes (seulement si aucune commande n'existe)
  if ((await prisma.order.count()) === 0) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    for (const [clientIndex, daysAgo, status, lines, pickupAfter, pickupTime] of ORDERS) {
      const createdAt = new Date(Date.now() - daysAgo * DAY - (clientIndex + 1) * 3600000);
      const [hh, mm] = pickupTime.split(':').map(Number);
      const pickupAt = new Date(today.getTime() + (pickupAfter - daysAgo) * DAY + (hh * 60 + mm) * 60000);
      const items = lines.map(([name, quantity]) => {
        const a = articleOf(name);
        return { articleId: a.id, quantity, unitPrice: a.price };
      });
      const total = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
      await prisma.order.create({
        data: {
          userId: clients[clientIndex].id,
          total,
          status,
          pickupAt,
          createdAt,
          token: crypto.randomBytes(12).toString('hex'),
          items: { create: items },
        },
      });
    }
    console.log(`🧾 ${ORDERS.length} commandes de test ajoutées.`);
  }

  console.log(`🧪 Données de test prêtes : ${CLIENTS.length} clients (mot de passe ${CLIENT_PASSWORD}), ${CATEGORIES.length} catégories, ${ARTICLES.length} articles.`);
}

module.exports = { seedTestData };
