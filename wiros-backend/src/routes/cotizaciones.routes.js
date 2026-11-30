const router     = require('express').Router();
const controller = require('../controllers/cotizaciones.controller');
const { verify } = require('../middlewares/auth.middleware');

router.get('/',            verify, controller.getAll);
router.get('/:id',         verify, controller.getById);
router.post('/',           verify, controller.create);
router.put('/:id',         verify, controller.update);
router.patch('/:id/estado',verify, controller.changeEstado);
router.get('/:id/pdf',     verify, controller.generarPDF);
router.post('/:id/enviar', verify, controller.enviar);

module.exports = router;