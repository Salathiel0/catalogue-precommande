const router = require('express').Router();
const ctrl = require('../controllers/clients.controller');
const { validate } = require('../middlewares/validate');
const { authRequired, isAdmin } = require('../middlewares/auth');
const { clientQuerySchema, idParamSchema } = require('../schemas');

router.use(authRequired, isAdmin);

router.get('/', validate(clientQuerySchema, 'query'), ctrl.list);
router.get('/:id', validate(idParamSchema, 'params'), ctrl.getOne);

module.exports = router;
