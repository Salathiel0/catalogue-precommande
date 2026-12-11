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

const CATEGORIES = ['Chaussures', 'Sacs', 'Montres', 'Audio', 'Vêtements', 'Accessoires', 'Téléphonie', 'Beauté'];

const ARTICLES = [
  { name: 'Sneakers Urban Flow', description: 'Baskets confortables, semelle amortissante, idéales pour la ville.', price: 25000, stock: 12, category: 'Chaussures' },
  { name: 'Sandales Cuir Abidjan', description: 'Sandales en cuir véritable, fabrication artisanale.', price: 12000, stock: 20, category: 'Chaussures' },
  { name: 'Mocassins Business', description: 'Mocassins élégants pour le bureau, cuir souple.', price: 30000, stock: 6, category: 'Chaussures' },
  { name: 'Sac à dos Voyager', description: 'Sac 25 L résistant à l’eau avec compartiment pour ordinateur portable.', price: 18500, stock: 8, category: 'Sacs' },
  { name: 'Sac à main Pagne', description: 'Sac à main en tissu pagne, doublure intérieure, fermeture éclair.', price: 14000, stock: 10, category: 'Sacs' },
  { name: 'Montre Classic Gold', description: 'Montre élégante, bracelet acier, étanche 30 m.', price: 32000, stock: 5, category: 'Montres' },
  { name: 'Montre connectée FitPro', description: 'Suivi du sommeil, des pas et du rythme cardiaque, 7 jours d’autonomie.', price: 27500, stock: 9, category: 'Montres' },
  { name: 'Casque Bluetooth Pulse', description: 'Casque sans fil, 30 h d’autonomie, réduction de bruit.', price: 21000, stock: 3, category: 'Audio', state: 'A_ACHE' },
  { name: 'Écouteurs sans fil Buds', description: 'Écouteurs Bluetooth avec boîtier de charge, son clair.', price: 15000, stock: 15, category: 'Audio' },
  { name: 'Enceinte portable Boom', description: 'Enceinte Bluetooth étanche, 12 h de musique.', price: 19000, stock: 7, category: 'Audio' },
  { name: 'Robe Wax Élégance', description: 'Robe en tissu wax, coupe moderne, plusieurs tailles disponibles.', price: 15000, stock: 0, category: 'Vêtements' },
  { name: 'Chemise Lin Homme', description: 'Chemise légère en lin, parfaite pour la chaleur.', price: 11000, stock: 14, category: 'Vêtements' },
  { name: 'Ensemble Bazin Brodé', description: 'Ensemble en bazin riche, broderies à la main.', price: 45000, stock: 4, category: 'Vêtements' },
  { name: 'Lunettes de soleil Aviator', description: 'Verres polarisés, protection UV400, monture légère.', price: 9500, stock: 10, category: 'Accessoires', state: 'A_ACHE' },
  { name: 'Ceinture Cuir Tressé', description: 'Ceinture en cuir tressé, boucle métal.', price: 7500, stock: 18, category: 'Accessoires' },
  { name: 'Coque téléphone antichoc', description: 'Coque renforcée aux angles, compatible avec la plupart des modèles.', price: 3500, stock: 40, category: 'Téléphonie' },
  { name: 'Chargeur rapide 25 W', description: 'Chargeur USB-C charge rapide, câble inclus.', price: 6500, stock: 25, category: 'Téléphonie' },
  { name: 'Power bank 20 000 mAh', description: 'Batterie externe, deux ports USB, recharge 4 fois un téléphone.', price: 13000, stock: 11, category: 'Téléphonie' },
  { name: 'Beurre de karité pur', description: 'Karité naturel non raffiné, pot de 250 g.', price: 3000, stock: 30, category: 'Beauté' },
  { name: 'Parfum Oud Royal', description: 'Eau de parfum 100 ml, notes boisées et ambrées.', price: 22000, stock: 6, category: 'Beauté' },
];

// [client (index), jours avant aujourd'hui, statut, [[article, quantité], ...], retrait (jours après la commande), heure de retrait]
const ORDERS = [
  [0, 28, 'RECUPEREE', [['Sneakers Urban Flow', 1], ['Coque téléphone antichoc', 2]], 2, '10:00'],
  [1, 25, 'RECUPEREE', [['Montre Classic Gold', 1]], 1, '15:30'],
  [2, 22, 'RECUPEREE', [['Sac à main Pagne', 1], ['Beurre de karité pur', 3]], 3, '11:00'],
  [3, 20, 'ANNULEE', [['Enceinte portable Boom', 1]], 2, '17:00'],
  [4, 17, 'RECUPEREE', [['Ensemble Bazin Brodé', 1], ['Ceinture Cuir Tressé', 1]], 4, '09:30'],
  [5, 14, 'RECUPEREE', [['Power bank 20 000 mAh', 1], ['Chargeur rapide 25 W', 1]], 1, '18:00'],
  [0, 12, 'RECUPEREE', [['Parfum Oud Royal', 1]], 2, '14:00'],
  [1, 10, 'ANNULEE', [['Mocassins Business', 1]], 3, '10:30'],
  [2, 8, 'RECUPEREE', [['Écouteurs sans fil Buds', 2]], 1, '16:00'],
  [3, 6, 'PRETE', [['Montre connectée FitPro', 1], ['Coque téléphone antichoc', 1]], 7, '12:00'],
  [4, 4, 'CONFIRMEE', [['Sandales Cuir Abidjan', 2]], 6, '10:00'],
  [5, 3, 'PRETE', [['Sac à dos Voyager', 1]], 4, '15:00'],
  [0, 2, 'CONFIRMEE', [['Chemise Lin Homme', 2], ['Ceinture Cuir Tressé', 1]], 5, '11:30'],
  [1, 1, 'EN_ATTENTE', [['Sneakers Urban Flow', 1], ['Écouteurs sans fil Buds', 1]], 3, '17:30'],
  [2, 1, 'EN_ATTENTE', [['Beurre de karité pur', 5]], 2, '09:00'],
  [3, 0, 'EN_ATTENTE', [['Power bank 20 000 mAh', 1]], 2, '14:30'],
  [5, 0, 'EN_ATTENTE', [['Parfum Oud Royal', 1], ['Chargeur rapide 25 W', 2]], 1, '16:30'],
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

  // Articles (ajoutés seulement s'ils n'existent pas déjà sous ce nom)
  for (const { category, ...a } of ARTICLES) {
    if (!(await prisma.article.findFirst({ where: { name: a.name } }))) {
      await prisma.article.create({ data: { state: 'EN_STOCK', ...a, categoryId: categoryId(category) } });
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
