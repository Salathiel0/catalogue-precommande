const router = require('express').Router();
const ctrl = require('../controllers/stats.controller');
const { authRequired, isAdmin } = require('../middlewares/auth');

router.get('/', authRequired, isAdmin, ctrl.get);

module.exports = router;
