const jwt = require('jsonwebtoken');

const verify = (req, res, next) => {
  const authHeader  = req.headers['authorization'];
  const tokenHeader = authHeader && authHeader.split(' ')[1];
  const tokenQuery  = req.query.token;
  const token       = tokenHeader || tokenQuery;

  if (!token) {
    return res.status(401).json({ mensaje: 'Token no proporcionado' });
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.usuario   = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ mensaje: 'Token inválido o expirado' });
  }
};
const isAdmin = (req, res, next) => {
  if (req.usuario.rol !== 'admin') {
    return res.status(403).json({ mensaje: 'Acceso denegado — solo administradores' });
  }
  next();
};
const isVendedor = (req, res, next) => {
  if (req.usuario.rol !== 'vendedor') {
    return res.status(403).json({ mensaje: 'Acceso denegado — solo vendedores' });
  }
  next();
};
const isInventario = (req, res, next) => {
  if (req.usuario.rol !== 'inventario') {
    return res.status(403).json({ mensaje: 'Acceso denegado — solo encargado de inventario' });
  }
  next();
};
// Middleware genérico: allowRoles('admin','inventario')
const allowRoles = (...roles) => (req, res, next) => {
  if (!roles.includes(req.usuario.rol)) {
    return res.status(403).json({ mensaje: 'Acceso denegado' });
  }
  next();
};
module.exports = { verify, isAdmin, isVendedor, isInventario, allowRoles };