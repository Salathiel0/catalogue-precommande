const router = require('express').Router();
const ctrl = require('../controllers/notifications.controller');
const { validate } = require('../middlewares/validate');
const { authRequired } = require('../middlewares/auth');
const { notificationQuerySchema, idParamSchema } = require('../schemas');

router.use(authRequired);

// Les routes fixes doivent rester AVANT "/:id/read"
router.get('/stream', ctrl.stream);
router.get('/', validate(notificationQuerySchema, 'query'), ctrl.list);
router.patch('/read-all', ctrl.markAllRead);
router.patch('/:id/read', validate(idParamSchema, 'params'), ctrl.markRead);

module.exports = router;
