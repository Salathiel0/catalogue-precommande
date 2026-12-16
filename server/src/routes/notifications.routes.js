const router = require('express').Router();
const ctrl = require('../controllers/notifications.controller');
const { validate } = require('../middlewares/validate');
const { authRequired } = require('../middlewares/auth');
const { notificationQuerySchema, pushSubscribeSchema, pushUnsubscribeSchema, idParamSchema } = require('../schemas');

router.use(authRequired);

// Les routes fixes doivent rester AVANT "/:id"
router.get('/stream', ctrl.stream);
router.get('/push/key', ctrl.pushKey);
router.post('/push/subscribe', validate(pushSubscribeSchema), ctrl.subscribe);
router.post('/push/unsubscribe', validate(pushUnsubscribeSchema), ctrl.unsubscribe);
router.post('/push/test', ctrl.test);
router.get('/', validate(notificationQuerySchema, 'query'), ctrl.list);
router.patch('/read-all', ctrl.markAllRead);
router.delete('/read', ctrl.clearRead);
router.patch('/:id/read', validate(idParamSchema, 'params'), ctrl.markRead);
router.delete('/:id', validate(idParamSchema, 'params'), ctrl.remove);

module.exports = router;
