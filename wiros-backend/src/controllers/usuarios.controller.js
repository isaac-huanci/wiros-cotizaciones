// ============================================================
// CONTROLLER DE USUARIOS
// Solo accesible por ADMINISTRADOR
// Wiros Servidores E.I.R.L.
// ============================================================
const bcrypt = require('bcryptjs');
const db     = require('../config/db');
const path   = require('path');
const fs     = require('fs');

// Obtener todos los usuarios
const getAll = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id, nombre, apellido, email, telefono, dni, 
              foto_perfil, rol, estado, created_at 
       FROM usuarios 
       ORDER BY created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

// Obtener usuario por ID (perfil completo)
const getById = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id, nombre, apellido, email, telefono, dni,
              foto_perfil, rol, estado, created_at
       FROM usuarios WHERE id = ?`,
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    }
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

// Crear usuario nuevo
const create = async (req, res) => {
  const { nombre, apellido, email, password, telefono, dni, rol } = req.body;

  if (!nombre || !apellido || !email || !password || !rol) {
    return res.status(400).json({
      mensaje: 'Campos obligatorios: nombre, apellido, email, password, rol'
    });
  }

  try {
    // Verificar email duplicado
    const [existe] = await db.query(
      'SELECT id FROM usuarios WHERE email = ?', [email]
    );
    if (existe.length > 0) {
      return res.status(400).json({ mensaje: 'El email ya está registrado' });
    }

    const hash        = await bcrypt.hash(password, 10);
    const foto_perfil = req.file ? req.file.filename : null;

    const [result] = await db.query(
      `INSERT INTO usuarios 
       (nombre, apellido, email, password, telefono, dni, foto_perfil, rol) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [nombre, apellido, email, hash, telefono, dni, foto_perfil, rol]
    );

    // Auditoría
    await db.query(
      'INSERT INTO auditoria (usuario_id, accion, detalle) VALUES (?, ?, ?)',
      [req.usuario.id, 'CREAR_USUARIO', `Usuario creado: ${email} — rol: ${rol}`]
    );

    res.status(201).json({
      mensaje:    'Usuario creado correctamente',
      usuario_id: result.insertId,
    });
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

// Actualizar usuario
const update = async (req, res) => {
  const { nombre, apellido, email, telefono, dni, rol, password } = req.body;
  const { id } = req.params;

  // Vendedor solo puede editar su propio perfil
  if (req.usuario.rol !== 'admin' && req.usuario.id !== parseInt(id)) {
    return res.status(403).json({ mensaje: 'Solo puedes editar tu propio perfil' });
  }

  // Si es vendedor no puede cambiar su rol
  const rolFinal = req.usuario.rol === 'admin' ? rol : req.usuario.rol;

  try {
    const [existe] = await db.query(
      'SELECT id, foto_perfil FROM usuarios WHERE id = ?', [id]
    );
    if (existe.length === 0) {
      return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    }

    let foto_perfil = existe[0].foto_perfil;




    if (req.file) {
      if (foto_perfil) {
        const oldPath = path.join(__dirname, '../../uploads', foto_perfil);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      foto_perfil = req.file.filename;
    } else if (req.body.foto_perfil === '') {
      // Eliminar foto
      if (foto_perfil) {
        const oldPath = path.join(__dirname, '../../uploads', foto_perfil);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      foto_perfil = null;
    }

    // Si viene nueva contraseña la encriptamos
    if (password && password.trim() !== '') {
      const hash = await bcrypt.hash(password, 10);
      await db.query(
        `UPDATE usuarios 
         SET nombre=?, apellido=?, email=?, telefono=?, dni=?, foto_perfil=?, rol=?, password=?
         WHERE id=?`,
        [nombre, apellido, email, telefono, dni, foto_perfil, rolFinal, hash, id]
      );
    } else {
      // Sin cambio de contraseña
      await db.query(
        `UPDATE usuarios 
         SET nombre=?, apellido=?, email=?, telefono=?, dni=?, foto_perfil=?, rol=?
         WHERE id=?`,
        [nombre, apellido, email, telefono, dni, foto_perfil, rolFinal, id]
      );
    }

    // Auditoría
    await db.query(
      'INSERT INTO auditoria (usuario_id, accion, detalle) VALUES (?, ?, ?)',
      [req.usuario.id, 'ACTUALIZAR_USUARIO', `Usuario actualizado ID: ${id}`]
    );

    res.json({ mensaje: 'Usuario actualizado correctamente' });
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

// Cambiar estado activo/inactivo
const changeEstado = async (req, res) => {
  const { estado } = req.body;
  const { id }     = req.params;

  if (!['activo', 'inactivo'].includes(estado)) {
    return res.status(400).json({ mensaje: 'Estado inválido — use: activo o inactivo' });
  }

  try {
    const [existe] = await db.query(
      'SELECT id FROM usuarios WHERE id = ?', [id]
    );
    if (existe.length === 0) {
      return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    }

    await db.query(
      'UPDATE usuarios SET estado = ? WHERE id = ?',
      [estado, id]
    );

    // Auditoría
    await db.query(
      'INSERT INTO auditoria (usuario_id, accion, detalle) VALUES (?, ?, ?)',
      [req.usuario.id, 'CAMBIAR_ESTADO_USUARIO',
       `Usuario ID: ${id} → estado: ${estado}`]
    );

    res.json({ mensaje: `Usuario ${estado} correctamente` });
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

module.exports = { getAll, getById, create, update, changeEstado };