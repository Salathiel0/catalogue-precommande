// Application Express (séparée de index.js pour pouvoir être testée)
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config');
const { notFound, errorHandler } = require('./middlewares/error');

const app = express();

// Derrière un hébergeur (proxy) : vraie IP du visiteur pour les limites anti-abus, et vrai protocole (https) pour les liens
app.set('trust proxy', config.trustProxy);

// En-têtes de sécurité. "cross-origin" : le frontend (autre port) doit pouvoir afficher /uploads.
// Pas de CSP : le site servi ci-dessous charge Google Traduction et les tuiles OpenStreetMap,
// qui exigent aussi l'envoi du Referer (d'où la politique strict-origin-when-cross-origin).
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);

app.use(
  cors({
    origin: (origin, cb) => cb(null, !origin || config.clientOrigins.includes(origin)),
  })
);
app.use(express.json({ limit: '1mb' }));

// Images uploadées
app.use('/uploads', express.static(config.uploadDir, { maxAge: '7d', fallthrough: true }));

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/articles', require('./routes/articles.routes'));
app.use('/api/categories', require('./routes/categories.routes'));
app.use('/api/notifications', require('./routes/notifications.routes'));
app.use('/api/orders', require('./routes/orders.routes'));
app.use('/api/clients', require('./routes/clients.routes'));
app.use('/api/shopinfo', require('./routes/shopinfo.routes'));
app.use('/api/stats', require('./routes/stats.routes'));
app.get('/api/r/:token', require('./controllers/receipt.controller').show);

// Site (client/dist), s'il a été construit avec « npm run build » : un seul serveur pour tout (ex. Render).
// Toute adresse hors /api et /uploads renvoie index.html (le routage est fait par React Router).
const clientDist = path.resolve(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(
    express.static(clientDist, {
      index: false,
      maxAge: '1h',
      // Service worker des notifications : toujours relu, pour que les mises à jour arrivent tout de suite
      setHeaders: (res, file) => file.endsWith('sw.js') && res.setHeader('Cache-Control', 'no-cache'),
    })
  );
  app.get(/^\/(?!api\/|uploads\/).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use(notFound);
app.use(errorHandler);

module.exports = app;
