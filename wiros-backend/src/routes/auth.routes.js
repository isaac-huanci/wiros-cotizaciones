const router     = require('express').Router();
const controller = require('../controllers/auth.controller');
const { verify } = require('../middlewares/auth.middleware');

router.post('/login',  controller.login);
router.post('/logout', verify, controller.logout);
router.get('/me',      verify, controller.me);

module.exports = router;