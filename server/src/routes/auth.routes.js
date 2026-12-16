const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const ctrl = require('../controllers/auth.controller');
const { validate } = require('../middlewares/validate');
const { authRequired } = require('../middlewares/auth');
const { registerSchema, loginSchema, changePasswordSchema } = require('../schemas');

// Anti force-brute : 30 tentatives / 15 min / IP sur l'inscription et la connexion
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { code: 'too_many_requests', message: 'Trop de tentatives. Réessayez dans quelques minutes.' },
});

router.post('/register', authLimiter, validate(registerSchema), ctrl.register);
router.post('/login', authLimiter, validate(loginSchema), ctrl.login);
router.post('/logout', authRequired, ctrl.logout);
router.get('/me', authRequired, ctrl.me);
router.patch('/password', authRequired, validate(changePasswordSchema), ctrl.changePassword);

module.exports = router;
