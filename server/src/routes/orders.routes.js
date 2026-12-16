const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { msg } = require('../messages');
const ctrl = require('../controllers/orders.controller');
const { validate } = require('../middlewares/validate');
const { authRequired, isAdmin } = require('../middlewares/auth');
const { uploadOrderImage } = require('../middlewares/upload');
const { orderCreateSchema, orderStatusSchema, orderQuerySchema, idParamSchema } = require('../schemas');

router.use(authRequired);

// Anti-abus : chaque commande réserve du stock, un compte ne doit pas pouvoir bloquer toute la boutique.
// 10 commandes / 15 min par compte (compté par compte connecté, pas par adresse IP).
const orderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `user:${req.user.id}`,
  message: { code: 'too_many_orders', message: msg('too_many_orders') },
});

// Client
router.post('/', orderLimiter, validate(orderCreateSchema), ctrl.create);
router.get('/my', ctrl.listMine);
router.post('/:id/image', validate(idParamSchema, 'params'), uploadOrderImage, ctrl.attachImage); // bon de commande en image
router.patch('/:id/cancel', validate(idParamSchema, 'params'), ctrl.cancelMine); // annulation par le client (en attente / confirmée)

// Admin (les routes fixes doivent rester AVANT "/:id")
router.get('/', isAdmin, validate(orderQuerySchema, 'query'), ctrl.listAll);
router.get('/pending-count', isAdmin, ctrl.pendingCount);
router.patch('/:id/status', isAdmin, validate(idParamSchema, 'params'), validate(orderStatusSchema), ctrl.updateStatus);

// Client (ses commandes) ou admin (toutes)
router.get('/:id/whatsapp', validate(idParamSchema, 'params'), ctrl.whatsapp);
router.get('/:id', validate(idParamSchema, 'params'), ctrl.getOne);

module.exports = router;
