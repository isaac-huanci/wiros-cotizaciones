const router     = require('express').Router();
const controller = require('../controllers/reportes.controller');
const { verify, isAdmin } = require('../middlewares/auth.middleware');

router.get('/',    verify, isAdmin, controller.getReporte);
router.get('/pdf', verify, isAdmin, controller.exportarPDF);

module.exports = router;