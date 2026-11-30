// ============================================================
// CONTROLLER DE AUTENTICACIÓN
// ============================================================
const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const db     = require('../config/db');

// Login
const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ mensaje: 'Email y contraseña son requeridos' });
  }

  try {
    const [rows] = await db.query(
      'SELECT * FROM usuarios WHERE email = ? AND estado = "activo"',
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({ mensaje: 'Credenciales incorrectas' });
    }

    const usuario = rows[0];
    const valid   = await bcrypt.compare(password, usuario.password);

    if (!valid) {
      return res.status(401).json({ mensaje: 'Credenciales incorrectas' });
    }

    const token = jwt.sign(
      {
        id:       usuario.id,
        nombre:   usuario.nombre,
        apellido: usuario.apellido,
        email:    usuario.email,
        rol:      usuario.rol,
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    // Registrar en auditoría
    await db.query(
      'INSERT INTO auditoria (usuario_id, accion, detalle) VALUES (?, ?, ?)',
      [usuario.id, 'LOGIN', `Inicio de sesión exitoso — ${new Date().toISOString()}`]
    );

    res.json({
      mensaje: 'Login exitoso',
      token,
      usuario: {
        id:          usuario.id,
        nombre:      usuario.nombre,
        apellido:    usuario.apellido,
        email:       usuario.email,
        rol:         usuario.rol,
        foto_perfil: usuario.foto_perfil,
      },
    });
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

// Logout
const logout = async (req, res) => {
  try {
    await db.query(
      'INSERT INTO auditoria (usuario_id, accion, detalle) VALUES (?, ?, ?)',
      [req.usuario.id, 'LOGOUT', `Cierre de sesión — ${new Date().toISOString()}`]
    );
    res.json({ mensaje: 'Logout exitoso' });
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

// Me — obtener usuario actual
const me = async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, nombre, apellido, email, telefono, dni, foto_perfil, rol, estado FROM usuarios WHERE id = ?',
      [req.usuario.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    }
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

module.exports = { login, logout, me };