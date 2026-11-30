const router     = require('express').Router();
const controller = require('../controllers/clientes.controller');
const { verify } = require('../middlewares/auth.middleware');

router.get('/',    verify, controller.getAll);
router.get('/:id', verify, controller.getById);
router.post('/',   verify, controller.create);
router.put('/:id', verify, controller.update);

module.exports = router;