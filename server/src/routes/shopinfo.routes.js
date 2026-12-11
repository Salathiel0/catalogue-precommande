const router = require('express').Router();
const ctrl = require('../controllers/shopinfo.controller');
const { validate } = require('../middlewares/validate');
const { authRequired, isAdmin } = require('../middlewares/auth');
const { uploadShopImages } = require('../middlewares/upload');
const { shopInfoSchema } = require('../schemas');

router.get('/', ctrl.get); // public : sert la landing page
router.put('/', authRequired, isAdmin, uploadShopImages, validate(shopInfoSchema), ctrl.update);

module.exports = router;
