// ============================================================
// CONTROLLER DE CLIENTES
// Accesible por VENDEDOR y ADMIN
// ============================================================
const db = require('../config/db');

// Obtener todos los clientes
const getAll = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT c.id, c.razon_social, c.nombre, c.ruc, 
              c.telefono, c.email, c.created_at,
              u.nombre AS vendedor_nombre,
              u.apellido AS vendedor_apellido
       FROM clientes c
       INNER JOIN usuarios u ON c.created_by = u.id
       ORDER BY c.created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

// Obtener cliente por ID
const getById = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT c.id, c.razon_social, c.nombre, c.ruc,
              c.telefono, c.email, c.created_at,
              u.nombre AS vendedor_nombre,
              u.apellido AS vendedor_apellido
       FROM clientes c
       INNER JOIN usuarios u ON c.created_by = u.id
       WHERE c.id = ?`,
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ mensaje: 'Cliente no encontrado' });
    }
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

// Crear cliente nuevo
const create = async (req, res) => {
  const { razon_social, nombre, ruc, telefono, email } = req.body;

  if (!razon_social || !nombre || !ruc) {
    return res.status(400).json({ 
      mensaje: 'Campos obligatorios: razon_social, nombre, ruc' 
    });
  }

  try {
    // Verificar RUC duplicado
    const [existe] = await db.query(
      'SELECT id FROM clientes WHERE ruc = ?', [ruc]
    );
    if (existe.length > 0) {
      return res.status(400).json({ mensaje: 'El RUC ya está registrado' });
    }

    const [result] = await db.query(
      `INSERT INTO clientes 
       (razon_social, nombre, ruc, telefono, email, created_by) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [razon_social, nombre, ruc, telefono, email, req.usuario.id]
    );

    // Auditoría
    await db.query(
      'INSERT INTO auditoria (usuario_id, accion, detalle) VALUES (?, ?, ?)',
      [req.usuario.id, 'CREAR_CLIENTE', `Cliente creado: ${razon_social} — RUC: ${ruc}`]
    );

    res.status(201).json({
      mensaje:    'Cliente registrado correctamente',
      cliente_id: result.insertId,
    });
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

// Actualizar cliente
const update = async (req, res) => {
  const { razon_social, nombre, ruc, telefono, email } = req.body;
  const { id } = req.params;

  try {
    const [existe] = await db.query(
      'SELECT id FROM clientes WHERE id = ?', [id]
    );
    if (existe.length === 0) {
      return res.status(404).json({ mensaje: 'Cliente no encontrado' });
    }

    // Verificar RUC duplicado en otro cliente
    const [dupRuc] = await db.query(
      'SELECT id FROM clientes WHERE ruc = ? AND id != ?', [ruc, id]
    );
    if (dupRuc.length > 0) {
      return res.status(400).json({ mensaje: 'El RUC ya está registrado en otro cliente' });
    }

    await db.query(
      `UPDATE clientes 
       SET razon_social=?, nombre=?, ruc=?, telefono=?, email=?
       WHERE id=?`,
      [razon_social, nombre, ruc, telefono, email, id]
    );

    // Auditoría
    await db.query(
      'INSERT INTO auditoria (usuario_id, accion, detalle) VALUES (?, ?, ?)',
      [req.usuario.id, 'ACTUALIZAR_CLIENTE', `Cliente actualizado ID: ${id} — RUC: ${ruc}`]
    );

    res.json({ mensaje: 'Cliente actualizado correctamente' });
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

module.exports = { getAll, getById, create, update };