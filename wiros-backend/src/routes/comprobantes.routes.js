const router     = require('express').Router();
const controller = require('../controllers/comprobantes.controller');
const { verify, allowRoles } = require('../middlewares/auth.middleware');

router.get('/',        verify, allowRoles('admin', 'vendedor'), controller.getAll);
router.get('/:id/pdf', verify, allowRoles('admin', 'vendedor'), controller.generarPDF);

module.exports = router;