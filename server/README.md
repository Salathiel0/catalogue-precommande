# API du catalogue de précommande

Backend **Node.js + Express + Prisma (SQLite)**. Messages en français ; le site est traduit à l'écran par Google Traduction (côté client).

## Installation

```bash
cd server
npm install
npm run setup             # génère Prisma, crée/met à jour la base SQLite, lance le seed
npm run dev               # http://localhost:4000
```

`npm run setup` peut être relancé à tout moment : il ajoute les nouveaux champs **sans effacer** les données existantes.

Comptes créés par le seed (les comptes **admin sont créés uniquement dans le code**, il n'existe aucune inscription admin sur le site) :

| Rôle   | Téléphone       | Mot de passe |
|--------|-----------------|--------------|
| ADMIN  | `000000000`     | `admin123`   |
| CLIENT (démo) | `2250700000000` | `client123` |

## Conventions

- Authentification : en-tête `Authorization: Bearer <jeton>` (JWT, 7 jours).
- Numéros : à l'inscription, **format international obligatoire** (`+225 07 00 00 00 00` ou `00225…`) ; un numéro local (`07…`) est refusé. Ils sont stockés en chiffres (`2250700000000`).
- Mot de passe : 8 caractères minimum, au moins une lettre et un chiffre.
- Erreurs : `{ "code": "phone_taken", "message": "…", "params": {…}, "errors": [{ "field", "code", "message" }] }`. Le **code** est converti en texte par l'interface ; `message` est le texte français de repli. Tous les codes sont dans `src/messages.js`.
- Listes paginées : `{ items, total, page, limit, pages }`.
- Images : envoi en `multipart/form-data`, JPG/PNG/WEBP/GIF, 5 Mo max, servies sur `/uploads/<fichier>`.

## Routes

### Auth
| Méthode | Route | Accès | Description |
|---|---|---|---|
| POST | `/api/auth/register` | public | `{ lastName, firstName, phone, password, confirmPassword }` → `{ token, user }` (rôle CLIENT forcé) |
| POST | `/api/auth/login` | public | `{ phone, password }` → `{ token, user }` |
| POST | `/api/auth/logout` | connecté | Ferme la session (le jeton ne fonctionne plus) |
| GET | `/api/auth/me` | connecté | `{ user }` |
| PATCH | `/api/auth/password` | connecté | `{ currentPassword, newPassword }` |

### Articles et catégories
| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/api/articles` | public | Filtres : `search`, `state`, `categoryId`, `sort`, `exclude`, `page`, `limit` |
| GET | `/api/articles/:id` | public | Détail (avec sa catégorie) |
| POST | `/api/articles` | admin | multipart : `name`, `description`, `price`, `state`, `stock`, `categoryId` (facultatif), `image` (obligatoire) |
| PUT | `/api/articles/:id` | admin | mêmes champs ; `image` facultative |
| DELETE | `/api/articles/:id` | admin | refusé (409) si l'article figure dans une commande |
| GET | `/api/categories` | public | `[{ id, name, articleCount }]` |
| POST / PUT / DELETE | `/api/categories[/:id]` | admin | créer, renommer, supprimer (les articles restent, « sans catégorie ») |

### Commandes
| Méthode | Route | Accès | Description |
|---|---|---|---|
| POST | `/api/orders` | client | `{ items: [{ articleId, quantity }], pickupDate: "AAAA-MM-JJ", pickupTime: "HH:MM" }`. Retrait **obligatoire**, dans le futur (30 min mini, 60 jours maxi), dans les heures de retrait de la boutique. Renvoie `{ order, whatsappMessage, whatsappUrl }` |
| GET | `/api/orders/my` | client | Mes commandes |
| PATCH | `/api/orders/:id/cancel` | client | Annule SA commande, **seulement** si « en attente » ou « confirmée » (sinon 409). Remet le stock, prévient l'admin |
| POST | `/api/orders/:id/image` | client (siennes) | Bon de commande en image (multipart, champ `image`) ; envoyé à la boutique par l'API WhatsApp si elle est configurée → `{ image, whatsapp: 'sent' \| 'failed' \| 'off' }` |
| GET | `/api/orders/:id/whatsapp` | client (siennes) / admin | Message et lien WhatsApp de la commande |
| GET | `/api/orders/:id` | client (siennes) / admin | Détail |
| GET | `/api/orders` | admin | Filtres : `status`, `client` (nom ou téléphone), `from`, `to`, `page`, `limit` ; renvoie aussi `pendingCount` |
| GET | `/api/orders/pending-count` | admin | `{ count }` |
| PATCH | `/api/orders/:id/status` | admin | `{ status }`. Prévient le client. Annuler remet le stock, réactiver le retire |

### Notifications
| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/api/notifications` | connecté | `{ items, unreadCount }` (`limit`) |
| PATCH | `/api/notifications/:id/read` | connecté | Marquer une notification comme lue |
| PATCH | `/api/notifications/read-all` | connecté | Tout marquer comme lu |
| GET | `/api/notifications/stream` | connecté | **Temps réel (Server-Sent Events)** : chaque nouvelle notification est poussée immédiatement |

Types : `ORDER_CREATED` (→ admin), `ORDER_CANCELLED_BY_CLIENT` (→ admin), `ORDER_STATUS_CHANGED` (→ client), `ORDER_CANCELLED_BY_ADMIN` (→ client). Table `Notification` : `id`, `userId`, `type`, `message`, `data` (JSON), `read`, `createdAt`.

### Clients, boutique, statistiques
| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/api/clients` | admin | `search` (nom ou téléphone), `page`, `limit` |
| GET | `/api/clients/:id` | admin | Fiche client + ses commandes |
| GET | `/api/shopinfo` | public | Infos « Ma boutique » (y compris à propos, secteur, position, heures de retrait, couleurs) |
| PUT | `/api/shopinfo` | admin | multipart : `name`, `description`, `about`, `sector`, `address`, `city`, `latitude`, `longitude`, `specialties`, `whatsapp`, `phone`, `email`, `hours`, `openTime`, `closeTime`, `primaryColor`, `buttonColor`, `logo`, `banner`, `removeLogo`, `removeBanner` |
| GET | `/api/stats` | admin | Totaux, en attente, chiffre d'affaires, commandes sur 14 jours, top articles |
| GET | `/api/health` | public | `{ status: "ok" }` |

## Message WhatsApp et photos

Un lien `wa.me` ne peut contenir que du **texte**, jamais d'image. Le message contient donc, pour chaque article : le nom, la quantité × le prix, et un **lien vers la photo** hébergée par le site (`PUBLIC_URL` + `/uploads/…`), puis le total, le nom du client et la date/heure de retrait. Pour que ces liens s'ouvrent depuis le téléphone de l'admin, le site doit être accessible sur internet (en local, ils pointent vers `localhost`).

## Structure

```
server/
├── prisma/        schema.prisma · seed.js
├── src/
│   ├── controllers/   logique métier
│   ├── routes/        déclaration des routes
│   ├── middlewares/   auth (JWT, admin) · validate (zod) · upload (multer) · erreurs
│   ├── utils/         http · fichiers · téléphone · WhatsApp · notifications · SSE
│   ├── messages.js    codes d'erreur et texte français de repli
│   ├── schemas.js     validation de toutes les entrées
│   └── app.js · index.js · config.js · prisma.js
└── uploads/       images envoyées
```
