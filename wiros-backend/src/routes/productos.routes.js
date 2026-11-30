const router     = require('express').Router();
const controller = require('../controllers/productos.controller');
const { verify, allowRoles } = require('../middlewares/auth.middleware');

// Cualquier usuario logueado puede LEER (el vendedor lo necesita para cotizar)
router.get('/',    verify, controller.getAll);
router.get('/:id', verify, controller.getById);

// Solo admin e inventario pueden escribir
router.post('/',                 verify, allowRoles('admin', 'inventario'), controller.create);
router.put('/:id',               verify, allowRoles('admin', 'inventario'), controller.update);
router.patch('/:id/estado',      verify, allowRoles('admin', 'inventario'), controller.changeEstado);
router.post('/:id/movimiento',   verify, allowRoles('admin', 'inventario'), controller.registrarMovimiento);
router.get('/:id/movimientos',   verify, allowRoles('admin', 'inventario'), controller.getMovimientos);

module.exports = router;