const router = require('express').Router();
const ctrl = require('../controllers/articles.controller');
const { validate } = require('../middlewares/validate');
const { authRequired, isAdmin } = require('../middlewares/auth');
const { uploadArticleImage } = require('../middlewares/upload');
const { articleCreateSchema, articleUpdateSchema, articleQuerySchema, idParamSchema } = require('../schemas');

// Public
router.get('/', validate(articleQuerySchema, 'query'), ctrl.list);
router.get('/:id', validate(idParamSchema, 'params'), ctrl.getOne);

// Admin : l'identifiant est validé AVANT l'upload pour ne pas stocker de fichier inutile
router.post('/', authRequired, isAdmin, uploadArticleImage, validate(articleCreateSchema), ctrl.create);
router.put('/:id', authRequired, isAdmin, validate(idParamSchema, 'params'), uploadArticleImage, validate(articleUpdateSchema), ctrl.update);
router.delete('/:id', authRequired, isAdmin, validate(idParamSchema, 'params'), ctrl.remove);

module.exports = router;
