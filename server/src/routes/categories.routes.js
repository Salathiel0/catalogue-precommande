const router = require('express').Router();
const ctrl = require('../controllers/categories.controller');
const { validate } = require('../middlewares/validate');
const { authRequired, isAdmin } = require('../middlewares/auth');
const { categorySchema, idParamSchema } = require('../schemas');

router.get('/', ctrl.list); // public : sert le filtre du catalogue
router.post('/', authRequired, isAdmin, validate(categorySchema), ctrl.create);
router.put('/:id', authRequired, isAdmin, validate(idParamSchema, 'params'), validate(categorySchema), ctrl.update);
router.delete('/:id', authRequired, isAdmin, validate(idParamSchema, 'params'), ctrl.remove);

module.exports = router;
