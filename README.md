# Catalogue de précommande

Site e-commerce de précommande avec **deux espaces** : client (catalogue par catégories, panier, retrait en boutique, commande par WhatsApp, annulation, notifications) et admin (articles, catégories, commandes, clients, boutique, statistiques). Interface en français, traduite dans d'autres langues par **Google Traduction**, pensée pour le téléphone, la tablette et l'ordinateur.

| Partie | Technologies |
|---|---|
| Frontend (`client/`) | React 18, Vite, React Router, Framer Motion, Google Traduction (widget), Leaflet (carte), recharts |
| Backend (`server/`) | Node.js, Express, Prisma, SQLite, JWT, bcrypt, Multer, zod, Server-Sent Events |

## Prérequis

Node.js **18.18 ou plus récent** (https://nodejs.org). Aucun autre service : la base SQLite est un simple fichier.

## Installation (avec Visual Studio Code)

1. Décompressez l'archive, puis dans VS Code : **Fichier > Ouvrir un dossier** et choisissez `catalogue-precommande`.
2. Ouvrez le terminal intégré : **Terminal > Nouveau terminal**.
3. Tapez ces trois commandes, l'une après l'autre :

```bash
npm run install:all      # installe tout (racine, serveur, client)
npm run setup            # crée / met à jour la base de données et le compte admin
             # lance le serveur ET le site
```

4. Ouvrez http://localhost:5173 dans le navigateur. Pour arrêter : `Ctrl + C`.

Le fichier `server/.env` est déjà prêt pour le développement.

### Vous aviez déjà une version précédente ?

Cette version ajoute des champs à la base (nom et prénom des clients, catégories, date de retrait, notifications, à propos et position de la boutique). Arrêtez le site (`Ctrl + C`), puis relancez simplement `npm run setup` puis `npm run dev` : la base est mise à jour **sans effacer** vos articles, clients et commandes. Les anciens clients (sans nom) s'affichent avec leur numéro.

### Si une commande échoue

| Message | Solution |
|---|---|
| `node` ou `npm` n'est pas reconnu | Installer Node.js (version LTS) depuis nodejs.org, puis rouvrir VS Code |
| « l'exécution de scripts est désactivée » (PowerShell) | Taper une fois `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, puis ouvrir un nouveau terminal. Ou choisir **Command Prompt** dans la liste des terminaux de VS Code |
| `EADDRINUSE` (port déjà utilisé) | Fermer l'ancien terminal qui lance le site, ou changer `PORT` dans `server/.env` |
| Erreur Prisma pendant `npm run setup` | Vérifier la connexion internet (Prisma télécharge un moteur la première fois), puis relancer |
| Page blanche ou « Impossible de joindre le serveur » | Vérifier que `npm run dev` tourne et que http://localhost:4000/api/health répond |

## Comptes de test

| Rôle | Téléphone | Mot de passe | Arrive sur |
|---|---|---|---|
| Admin | `000000000` | `admin123` | `/admin/dashboard` |
| Client (démo) | `2250700000000` | `client123` | `/catalog` |

Les comptes **admin sont créés dans le code** (`server/prisma/seed.js`) : il n'existe aucune inscription admin sur le site. Changez le mot de passe admin dès la première connexion. L'inscription du site ne crée que des **clients** (nom, prénom, numéro WhatsApp international, mot de passe avec indicateur de force).

## Ce que fait le site

**Client** : inscription avec nom, prénom et WhatsApp au format international (`+225 07 00 00 00 00`) · catalogue avec **catégories** (colonne latérale sur ordinateur, pastilles sur téléphone), recherche, filtres, tri · panier avec **date et heure de retrait obligatoires** · envoi de la commande par WhatsApp (message avec nom, prix, total, photos et retrait) · **annulation** d'une commande « en attente » ou « confirmée » · historique et statuts en direct · page **À propos** avec carte interactive · **notifications** en temps réel · choix de la langue.

**Admin** : tableau de bord · articles (avec catégorie) · **catégories** · commandes (date et heure de retrait, filtre par nom ou téléphone, statuts) · clients · **Ma boutique** (présentation, secteur, adresse et position sur la carte, heures de retrait, couleurs du site et des boutons) · notifications en temps réel.

## Parcours à tester

1. Connectez-vous en **admin** : onglet « Ma boutique ». Renseignez le nom, le **numéro WhatsApp** (avec l'indicatif, c'est lui qui reçoit les commandes), l'adresse, placez la boutique sur la carte, choisissez les heures de retrait et les couleurs.
2. Onglet « Catégories » : créez vos catégories. Onglet « Articles » : ajoutez un article avec photo et catégorie.
3. Déconnectez-vous, créez un compte client, choisissez des articles, ouvrez le panier, **choisissez la date et l'heure de retrait**, cliquez sur « Envoyer ma commande ».
4. Revenez en admin : la cloche signale la commande en temps réel. Changez son statut : le client est notifié. Le client peut aussi annuler tant que la commande est « en attente » ou « confirmée ».

## Langues

Le site est écrit en **français** (`client/src/texts/fr.json`) et traduit à l'écran par **Google Traduction** (widget gratuit, sans clé). Le sélecteur de langue est présent partout (accueil, connexion, espace client, espace admin) : il traduit **toute la page**, interface ET contenu saisi par l'admin (articles, catégories, présentation de la boutique). Le choix est mémorisé (cookie `googtrans`) et, au premier chargement, la langue du navigateur est utilisée si elle est proposée. Internet est nécessaire ; sans connexion, le site reste en français.

- **Ajouter une langue** : une ligne dans `LANGUAGES` de `client/src/lib/googleTranslate.js` (code Google, ex. `de`, `ar`, `pt`) et, si vous voulez, son drapeau dans `client/src/components/LanguageSwitcher.jsx`.
- **Empêcher la traduction** d'un élément : lui ajouter `translate="no"` (ou la classe `notranslate`). C'est déjà le cas du nom de la boutique.
- Le message WhatsApp et le reçu public sont en français.

## Message WhatsApp et photos

Un lien `wa.me` ne peut contenir que du texte, jamais d'image. Solution retenue, gratuite : chaque article du message est suivi d'un **lien vers sa photo**. Pour que ces liens s'ouvrent sur le téléphone de l'admin, le site doit être en ligne (voir `PUBLIC_URL` plus bas). Sur téléphone, un bouton « Envoyer avec les photos » joint en plus les **vraies photos** grâce au partage du navigateur : le client choisit ensuite la conversation de la boutique. Pour un envoi 100 % automatique (images comprises, sans action du client), il faudrait l'API **WhatsApp Business Cloud** de Meta (compte entreprise vérifié, modèles de messages approuvés, facturation à la conversation).

## Notifications

Technique retenue : **Server-Sent Events (SSE)**. Le serveur garde une connexion ouverte avec chaque navigateur connecté et pousse chaque notification instantanément. C'est plus simple et plus léger que les WebSockets (flux à sens unique, aucune dépendance, reconnexion automatique), et un rattrapage toutes les 30 secondes couvre les coupures. Les notifications sont enregistrées en base (table `Notification`) : elles ne se perdent pas si l'utilisateur est hors ligne.

## API

Toutes les routes, leurs paramètres et leurs droits sont documentés dans [`server/README.md`](server/README.md).

## Mise en production

```bash
npm run build              # crée client/dist
```

- Servez `client/dist` avec n'importe quel hébergeur statique (Nginx, Netlify…) et lancez le serveur avec `NODE_ENV=production` et un vrai `JWT_SECRET`, puis `npm start`.
- `server/.env` : `PUBLIC_URL` = adresse publique du site (ex. `https://ma-boutique.com`), utilisée pour les liens des photos dans le message WhatsApp ; `SHOP_UTC_OFFSET_MINUTES` = décalage horaire de la boutique (Abidjan = 0).
- Si l'API est sur un autre domaine : `VITE_API_URL="https://api.mon-site.com"` dans `client/.env` **avant** le build, et le domaine du site dans `CLIENT_URL` côté serveur.
- Derrière Nginx, ajouter `proxy_buffering off;` pour la route `/api/notifications/stream` (temps réel).
- Les images envoyées sont dans `server/uploads/` : à sauvegarder avec `server/prisma/dev.db`.
- La carte utilise OpenStreetMap (gratuit, sans clé) et nécessite internet.

## Structure

```
catalogue-precommande/
├── package.json         scripts globaux (install:all, setup, dev, build)
├── server/              API (voir server/README.md)
└── client/
    └── src/
        ├── texts/       fr.json (textes de l'interface) · index.js (fonction t)
        ├── context/     Auth, Cart, Shop, Theme, Notification
        ├── pages/       Landing, Login, Register, Catalog, ArticleDetail, Cart, OrderConfirmation,
        │                MyOrders, Profile, About, admin/*
        ├── components/  ui/ (boutons, champs, modales…), layout/, NotificationBell, LanguageSwitcher, MapView…
        ├── lib/         api, format, errors, validators, pickup, share, colors, googleTranslate
        └── styles/      base (jetons, mode sombre), components, pages, features (responsive)
```

---

## Nouveautés : traduction par Google Traduction, message WhatsApp détaillé, totaux admin

**Mise à jour d'une base existante** : arrêtez le serveur puis lancez, dans `server/`, `npx prisma db push --accept-data-loss` (supprime uniquement les anciennes colonnes de traduction : `translations`, `sourceLang`, `lang`).

### Traduction
Voir la section « Langues » plus haut : tout le site est traduit par Google Traduction, il n'y a plus de traductions enregistrées en base.

### Message WhatsApp à l'envoi de la commande
Il contient : « en attente de confirmation », un lien vers le reçu (photos), le nom du client, la date de retrait, et pour chaque article : nom, prix unitaire, quantité, sous-total et lien de la photo, puis le **total** et une demande de confirmation. WhatsApp (lien wa.me) ne peut pas joindre de fichiers : sur téléphone, le bouton « Envoyer avec les photos » joint les vraies photos. **En ligne, renseignez `PUBLIC_URL` dans `server/.env`** pour que les liens des photos et du reçu fonctionnent chez la boutique.

### Tableau de bord admin
Nouvelles cartes : valeur totale de tous les articles ajoutés (avec nombre d'articles et d'exemplaires) et total des commandes récupérées (statut « Récupérée »).

### Nouvelles routes
`GET /api/r/:token` (reçu public).
