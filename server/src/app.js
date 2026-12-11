// Application Express (séparée de index.js pour pouvoir être testée)
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config');
const { notFound, errorHandler } = require('./middlewares/error');

const app = express();

// Derrière un hébergeur (proxy) : vraie IP du visiteur pour les limites anti-abus, et vrai protocole (https) pour les liens
app.set('trust proxy', config.trustProxy);

// En-têtes de sécurité. "cross-origin" : le frontend (autre port) doit pouvoir afficher /uploads
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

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

app.use(notFound);
app.use(errorHandler);

module.exports = app;
