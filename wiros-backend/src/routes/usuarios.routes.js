const router     = require('express').Router();
const controller = require('../controllers/usuarios.controller');
const { verify, isAdmin } = require('../middlewares/auth.middleware');
const upload     = require('../middlewares/upload.middleware');

// Solo admin
router.get('/',             verify, isAdmin, controller.getAll);
router.get('/:id',          verify, isAdmin, controller.getById);
router.post('/',            verify, isAdmin, upload.single('foto_perfil'), controller.create);
router.patch('/:id/estado', verify, isAdmin, controller.changeEstado);

// Cualquier usuario puede actualizar SU PROPIO perfil
router.put('/:id', verify, upload.single('foto_perfil'), controller.update);

module.exports = router;