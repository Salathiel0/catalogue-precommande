// Informations de la boutique (une seule ligne, id = 1)
const prisma = require('../prisma');
const { asyncHandler } = require('../utils/http');
const config = require('../config');
const { removeUpload, publicPathOf } = require('../utils/files');

// Crée la ligne par défaut si elle n'existe pas encore
const getOrCreate = () => prisma.shopInfo.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

// whatsappApi : true si les commandes partent automatiquement par l'API WhatsApp Business (le site s'adapte)
const view = (shop) => ({ ...shop, whatsappApi: config.whatsapp.enabled });

// GET /api/shopinfo (public)
const get = asyncHandler(async (_req, res) => res.json(view(await getOrCreate())));

// PUT /api/shopinfo (admin, multipart : champs "logo" et "banner" optionnels)
const update = asyncHandler(async (req, res) => {
  const { removeLogo, removeBanner, ...fields } = req.body;
  const files = req.files || {};
  const current = await getOrCreate();

  const data = { ...fields };
  if (files.logo?.[0]) data.logo = publicPathOf(files.logo[0]);
  else if (removeLogo) data.logo = null;
  if (files.banner?.[0]) data.banner = publicPathOf(files.banner[0]);
  else if (removeBanner) data.banner = null;

  const saved = await prisma.shopInfo.update({ where: { id: 1 }, data });

  // Nettoyage des anciennes images remplacées ou supprimées
  if (data.logo !== undefined && current.logo !== saved.logo) removeUpload(current.logo);
  if (data.banner !== undefined && current.banner !== saved.banner) removeUpload(current.banner);

  res.json(view(saved));
});

module.exports = { get, update };
