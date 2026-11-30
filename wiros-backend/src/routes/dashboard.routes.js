const router     = require('express').Router();
const controller = require('../controllers/dashboard.controller');
const { verify, isAdmin } = require('../middlewares/auth.middleware');

router.get('/', verify, isAdmin, controller.getResumen);

module.exports = router;