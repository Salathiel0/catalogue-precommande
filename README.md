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

## Connexion : un seul appareil par compte

Chaque compte (client ou admin) n'a qu'**une session active**. Se connecter sur un nouvel appareil **déconnecte l'appareil précédent** : il reçoit tout de suite le message « Votre compte vient d'être connecté sur un autre appareil » (grâce au flux temps réel), ou à sa prochaine action. Le bouton « Se déconnecter » ferme la session aussi côté serveur : le jeton ne peut plus servir, même copié. Changer de mot de passe ferme les sessions des autres appareils. Les onglets d'un même navigateur partagent la même session.

## Envoi de la commande à la boutique

1. **Vérification** : dans le panier, « Envoyer ma commande » ouvre un récapitulatif. Il est présenté exactement comme la boutique le recevra : client, retrait (date, heure, lieu), articles avec photo, quantité, prix unitaire et sous-total, total à payer. Le client peut ajouter une **note pour la boutique** (500 caractères au plus : taille, emballage, personne qui viendra…), puis choisit « Modifier » ou « Confirmer et envoyer ».
2. **Enregistrement** : la commande est enregistrée et le stock réservé. Le site dessine le **bon de commande en image** (photos, prix, retrait, total, note) et l'enregistre sur le serveur.
3. **Envoi** :
   - **API WhatsApp Business configurée** (recommandé) : le serveur envoie le bon **automatiquement** au WhatsApp de la boutique. Le client n'a rien à faire. Voir ci-dessous.
   - **Sans API** : WhatsApp s'ouvre **directement dans la conversation de la boutique**, avec le message déjà rédigé. Le client n'a qu'à appuyer sur Envoyer.

Le message est organisé en rubriques :
- 🛍️ n° de commande et boutique ;
- 👤 client (nom, WhatsApp, date de la commande) ;
- 📅 retrait (date, heure, lieu) ;
- 📦 articles (quantité × prix = sous-total) ;
- 💰 total à payer et paiement ;
- 📝 note du client ;
- 🧾 lien du **bon de commande**.

Ce lien s'affiche dans WhatsApp avec l'aperçu du bon en image. Il ouvre une page propre, avec les photos, que la boutique peut consulter ou imprimer.

La page de confirmation indique où en est l'envoi. Elle permet de rouvrir WhatsApp et de voir le bon de commande.

Le bon et la note sont aussi visibles par l'admin, dans le détail de chaque commande.

### Activer l'envoi automatique (API WhatsApp Business de Meta)

1. Sur **developers.facebook.com**, créez une application de type « Business », ajoutez le produit **WhatsApp**, puis associez un numéro de téléphone (Meta fournit un numéro de test gratuit pour essayer).
2. Notez l'**identifiant du numéro** (Phone number ID) et créez un **jeton d'accès permanent** (utilisateur système dans le Business Manager, permission `whatsapp_business_messaging`).
3. Dans `server/.env` (ou dans **Environment** sur Render), ajoutez :
   ```
   WHATSAPP_TOKEN="votre jeton"
   WHATSAPP_PHONE_NUMBER_ID="identifiant du numéro"
   ```
   Le bon est envoyé au numéro WhatsApp renseigné dans **Ma boutique** (ou à `WHATSAPP_TO` s'il est rempli).
4. **Règle des 24 heures de Meta** : un message libre (image + légende) n'est accepté que si la boutique a écrit au numéro de l'API dans les dernières 24 h. Pour que les commandes arrivent à tout moment, créez un **modèle de message** dans le WhatsApp Manager, faites-le approuver, puis renseignez `WHATSAPP_TEMPLATE` (son nom) et `WHATSAPP_TEMPLATE_LANG` (ex. `fr`). Ce modèle doit avoir :
   - un en-tête de type **Image** ;
   - un corps avec 4 variables, par exemple : « Nouvelle commande {{1}} de {{2}}. Retrait : {{3}}. Total : {{4}}. Détail dans l'image. »

Si l'envoi automatique échoue (jeton expiré, fenêtre de 24 h dépassée…), la commande reste enregistrée, l'erreur est écrite dans le journal du serveur, et le client voit le bouton WhatsApp de secours.

## Notifications

Chaque notification a un **titre**, un **détail** (client, montant, date de retrait…) et un **lien** : la toucher ouvre directement la commande concernée.

| Événement | Qui est prévenu |
|---|---|
| Nouvelle commande (client, total, retrait) | admin |
| Commande annulée par le client | admin |
| Article épuisé après une commande | admin |
| Nouveau client inscrit | admin |
| Commande confirmée, prête, récupérée, remise en attente | client |
| Commande annulée par la boutique | client |
| **Rappel de retrait**, environ 2 h avant l'heure choisie (commande confirmée ou prête) | client |

**Où elles arrivent** :
- **Site ouvert** : temps réel (Server-Sent Events, rattrapage toutes les 30 s). Le site affiche un bandeau avec un bouton « Voir », joue un court son et met la pastille de la cloche à jour. Le nombre de non lues apparaît dans le titre de l'onglet, par exemple « (3) Ma boutique ».
- **Site fermé** : **notifications système** (Web Push), comme une application, sur le téléphone ou l'ordinateur. Chacun les active une fois par appareil, avec le bouton « Activer » dans la cloche ou sur la page Notifications. Elles marchent sur :
  - Android (Chrome, Edge, Firefox, Samsung) ;
  - ordinateur (Chrome, Edge, Firefox, Safari) ;
  - iPhone et iPad avec iOS 16.4 ou plus récent, une fois le site **ajouté à l'écran d'accueil** (Safari › Partager › « Sur l'écran d'accueil »).
- Elles fonctionnent en `localhost` et en **https** (Render est en https), mais pas en http sur une autre adresse.

**Page Notifications** (`/notifications`, et `/admin/notifications` dans le menu admin) :
- réglages de l'appareil (activer, tester, désactiver) et du son ;
- filtres Toutes et Non lues ;
- regroupement par jour ;
- chargement des plus anciennes ;
- marquer lu, supprimer, supprimer les lues.

**Sécurité** : les notifications système sont chiffrées de bout en bout. Elles suivent la règle « une session par compte » : un appareil déconnecté, ou remplacé par une connexion ailleurs, ne reçoit plus rien. Les clés (VAPID) sont créées automatiquement et gardées en base. Pour qu'elles ne changent jamais, même avec une base neuve, copiez-les dans `server/.env` (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`) : `npx web-push generate-vapid-keys` en crée une paire. Si les clés changent quand même, les appareils se réabonnent tout seuls à la connexion suivante.

**Son** : un seul onglet sonne si plusieurs sont ouverts. Les navigateurs n'autorisent le son qu'après un premier clic sur la page.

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
        ├── lib/         api, format, errors, validators, pickup, orderImage, orderSend, colors, googleTranslate
        └── styles/      base (jetons, mode sombre), components, pages, features (responsive)
```

---

## Nouveautés : connexion unique, son des notifications, bon de commande WhatsApp en image

**Mise à jour d'une base existante** : arrêtez le site (`Ctrl + C`), puis `npm run setup` et `npm run dev`. Quatre colonnes sont ajoutées (`User.sessionId`, `Order.image`, `Order.whatsappSentAt`, `Order.note`), sans rien effacer. Chacun devra se reconnecter une fois.

Corrections faites en même temps :
- la déconnexion ferme aussi la session côté serveur ; sans réseau au démarrage, le site ne déconnecte plus l'utilisateur ;
- le panier vérifie chaque article directement (avant : seulement les 200 premiers du catalogue) et se met à jour quand le nom ou la photo d'un article change ;
- admin, Commandes : le menu de statut ne se referme plus tout seul pendant le choix (il était recréé à chaque affichage) ;
- les photos des articles de démonstration (`/demo/…`) apparaissent dans le reçu et son aperçu WhatsApp ;
- connexion ou déconnexion dans un onglet : les autres onglets suivent.

## Nouveautés : traduction par Google Traduction, message WhatsApp détaillé, totaux admin

**Mise à jour d'une base existante** : arrêtez le serveur puis lancez, dans `server/`, `npx prisma db push --accept-data-loss` (supprime uniquement les anciennes colonnes de traduction : `translations`, `sourceLang`, `lang`).

### Traduction
Voir la section « Langues » plus haut : tout le site est traduit par Google Traduction, il n'y a plus de traductions enregistrées en base.

### Message WhatsApp à l'envoi de la commande
Remplacé par le **bon de commande en une image** : voir la section « Message WhatsApp » plus haut. **En ligne, renseignez `PUBLIC_URL` dans `server/.env`** pour que le lien du reçu fonctionne chez la boutique.

### Tableau de bord admin
Nouvelles cartes : valeur totale de tous les articles ajoutés (avec nombre d'articles et d'exemplaires) et total des commandes récupérées (statut « Récupérée »).

### Nouvelles routes
`GET /api/r/:token` (reçu public).
