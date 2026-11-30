// ============================================================
// CONTROLLER DE PRODUCTOS / INVENTARIO
// Wiros Servidores E.I.R.L.
// ============================================================
const db = require('../config/db');

// Listar productos con su stock (cualquier usuario logueado puede leer,
// el vendedor lo necesita para cotizar)
const getAll = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.id, p.nombre, p.codigo, p.descripcion, p.precio, p.estado,
             p.categoria, i.stock_actual, i.stock_minimo
      FROM productos p
      LEFT JOIN inventario i ON i.producto_id = p.id
      ORDER BY p.categoria ASC, p.nombre ASC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

const getById = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.*, i.stock_actual, i.stock_minimo
      FROM productos p
      LEFT JOIN inventario i ON i.producto_id = p.id
      WHERE p.id = ?
    `, [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ mensaje: 'Producto no encontrado' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

// Crear producto + stock inicial
const create = async (req, res) => {
  const { nombre, codigo, descripcion, precio, categoria, stock_inicial, stock_minimo } = req.body;

  if (!nombre || !precio) {
    return res.status(400).json({ mensaje: 'nombre y precio son requeridos' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [result] = await conn.query(
      `INSERT INTO productos (nombre, codigo, descripcion, precio, categoria, created_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [nombre, codigo || null, descripcion || null, precio, categoria || null, req.usuario.id]
    );
    const producto_id = result.insertId;

    const stockInicial = parseInt(stock_inicial) || 0;
    await conn.query(
      `INSERT INTO inventario (producto_id, stock_actual, stock_minimo) VALUES (?, ?, ?)`,
      [producto_id, stockInicial, parseInt(stock_minimo) || 0]
    );

    if (stockInicial > 0) {
      await conn.query(
        `INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id)
         VALUES (?, 'entrada', ?, 'Stock inicial de registro', ?)`,
        [producto_id, stockInicial, req.usuario.id]
      );
    }

    await conn.query(
      'INSERT INTO auditoria (usuario_id, accion, detalle) VALUES (?, ?, ?)',
      [req.usuario.id, 'CREAR_PRODUCTO', `Producto creado: ${nombre}`]
    );

    await conn.commit();
    res.status(201).json({ mensaje: 'Producto creado correctamente', producto_id });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  } finally {
    conn.release();
  }
};

// Editar datos del producto (no toca stock)
const update = async (req, res) => {
  const { nombre, codigo, descripcion, precio, categoria, stock_minimo } = req.body;
  const { id } = req.params;
  try {
    const [existe] = await db.query('SELECT id FROM productos WHERE id = ?', [id]);
    if (existe.length === 0) return res.status(404).json({ mensaje: 'Producto no encontrado' });

    await db.query(
      `UPDATE productos SET nombre=?, codigo=?, descripcion=?, precio=?, categoria=? WHERE id=?`,
      [nombre, codigo || null, descripcion || null, precio, categoria || null, id]
    );

    if (stock_minimo !== undefined) {
      await db.query('UPDATE inventario SET stock_minimo=? WHERE producto_id=?', [parseInt(stock_minimo) || 0, id]);
    }

    await db.query(
      'INSERT INTO auditoria (usuario_id, accion, detalle) VALUES (?, ?, ?)',
      [req.usuario.id, 'ACTUALIZAR_PRODUCTO', `Producto actualizado ID: ${id}`]
    );

    res.json({ mensaje: 'Producto actualizado correctamente' });
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

const changeEstado = async (req, res) => {
  const { estado } = req.body;
  const { id } = req.params;
  if (!['activo', 'inactivo'].includes(estado)) {
    return res.status(400).json({ mensaje: 'Estado inválido' });
  }
  try {
    await db.query('UPDATE productos SET estado=? WHERE id=?', [estado, id]);
    res.json({ mensaje: `Producto ${estado} correctamente` });
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

// Registrar movimiento manual (entrada de mercadería, ajuste, merma, etc.)
const registrarMovimiento = async (req, res) => {
  const { tipo, cantidad, motivo } = req.body;
  const { id } = req.params; // producto_id

  if (!['entrada', 'salida'].includes(tipo) || !cantidad || cantidad <= 0 || !motivo) {
    return res.status(400).json({ mensaje: 'tipo, cantidad (>0) y motivo son requeridos' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [inv] = await conn.query(
      'SELECT stock_actual FROM inventario WHERE producto_id = ? FOR UPDATE', [id]
    );
    if (inv.length === 0) {
      await conn.rollback();
      return res.status(404).json({ mensaje: 'Producto no encontrado en inventario' });
    }

    const stockActual = inv[0].stock_actual;
    if (tipo === 'salida' && stockActual < cantidad) {
      await conn.rollback();
      return res.status(400).json({ mensaje: 'Stock insuficiente para esta salida' });
    }

    const nuevoStock = tipo === 'entrada' ? stockActual + parseInt(cantidad) : stockActual - parseInt(cantidad);
    await conn.query('UPDATE inventario SET stock_actual=? WHERE producto_id=?', [nuevoStock, id]);

    await conn.query(
      `INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id)
       VALUES (?, ?, ?, ?, ?)`,
      [id, tipo, cantidad, motivo, req.usuario.id]
    );

    await conn.query(
      'INSERT INTO auditoria (usuario_id, accion, detalle) VALUES (?, ?, ?)',
      [req.usuario.id, 'MOVIMIENTO_INVENTARIO', `Producto ID ${id}: ${tipo} de ${cantidad} — ${motivo}`]
    );

    await conn.commit();
    res.json({ mensaje: 'Movimiento registrado correctamente', stock_actual: nuevoStock });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  } finally {
    conn.release();
  }
};

const getMovimientos = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT m.*, u.nombre AS usuario_nombre, u.apellido AS usuario_apellido
      FROM movimientos_inventario m
      INNER JOIN usuarios u ON m.usuario_id = u.id
      WHERE m.producto_id = ?
      ORDER BY m.fecha DESC
    `, [req.params.id]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

module.exports = { getAll, getById, create, update, changeEstado, registrarMovimiento, getMovimientos };