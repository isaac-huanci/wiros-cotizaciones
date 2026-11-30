// ============================================================
// CONTROLLER DE COTIZACIONES
// Wiros Servidores E.I.R.L.
// ============================================================
const db     = require('../config/db');
const PDFKit = require('pdfkit');

// Obtener todas las cotizaciones
const getAll = async (req, res) => {
  try {
    const { estado, cliente_id, fecha_inicio, fecha_fin } = req.query;
    let query = `
      SELECT c.id, c.numero_correlativo, c.fecha, c.estado,
             c.subtotal, c.igv, c.total, c.tasa_igv_aplicada,
             cl.razon_social, cl.nombre AS cliente_nombre, cl.ruc, cl.email AS cliente_email, cl.telefono AS cliente_telefono,
             u.nombre AS vendedor_nombre, u.apellido AS vendedor_apellido
      FROM cotizaciones c
      INNER JOIN clientes cl ON c.cliente_id = cl.id
      INNER JOIN usuarios u  ON c.usuario_id  = u.id
      WHERE 1=1
    `;
    const params = [];

    if (estado)       { query += ' AND c.estado = ?';     params.push(estado); }
    if (cliente_id)   { query += ' AND c.cliente_id = ?'; params.push(cliente_id); }
    if (fecha_inicio) { query += ' AND DATE(c.fecha) >= ?'; params.push(fecha_inicio); }
    if (fecha_fin)    { query += ' AND DATE(c.fecha) <= ?'; params.push(fecha_fin); }

    if (req.usuario.rol === 'vendedor') {
      query += ' AND c.usuario_id = ?';
      params.push(req.usuario.id);
    }

    query += ' ORDER BY c.fecha DESC';
    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

// Obtener cotización por ID con detalle
const getById = async (req, res) => {
  try {
    const [cot] = await db.query(
      `SELECT c.*, 
              cl.razon_social, cl.nombre AS cliente_nombre, 
              cl.ruc, cl.telefono AS cliente_telefono, cl.email AS cliente_email,
              u.nombre AS vendedor_nombre, u.apellido AS vendedor_apellido
       FROM cotizaciones c
       INNER JOIN clientes cl ON c.cliente_id = cl.id
       INNER JOIN usuarios u  ON c.usuario_id  = u.id
       WHERE c.id = ?`,
      [req.params.id]
    );
    if (cot.length === 0) {
      return res.status(404).json({ mensaje: 'Cotización no encontrada' });
    }

    const [detalle] = await db.query(
      'SELECT * FROM detalle_cotizacion WHERE cotizacion_id = ?',
      [req.params.id]
    );
    res.json({ ...cot[0], detalle });
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

// Crear cotización
const create = async (req, res) => {
  const { cliente_id, detalle, observaciones } = req.body;

  if (!cliente_id || !detalle || detalle.length === 0) {
    return res.status(400).json({ mensaje: 'cliente_id y detalle son requeridos' });
  }
  try {
    const tasa = 0.18;
    let subtotal = 0;
    for (const item of detalle) {
      if (item.producto_id) {
        const [prod] = await db.query(
          'SELECT nombre, precio FROM productos WHERE id = ? AND estado = "activo"',
          [item.producto_id]
        );
        if (prod.length === 0) {
          return res.status(400).json({ mensaje: `Producto ID ${item.producto_id} no existe o está inactivo` });
        }
        // precio fijo desde inventario — se ignora cualquier precio enviado desde el frontend
        item.descripcion     = prod[0].nombre;
        item.precio_unitario = parseFloat(prod[0].precio);
      }
      item.subtotal = item.cantidad * item.precio_unitario;
      subtotal += item.subtotal;
    }

    const igv   = parseFloat((subtotal * tasa).toFixed(2));
    const total = parseFloat((subtotal + igv).toFixed(2));

    const [lastCot] = await db.query(
      'SELECT numero_correlativo FROM cotizaciones ORDER BY id DESC LIMIT 1'
    );
    let numero = 1;
    if (lastCot.length > 0) {
      const last = lastCot[0].numero_correlativo;
      numero = parseInt(last.replace('COT-', '')) + 1;
    }
    const numero_correlativo = `COT-${String(numero).padStart(3, '0')}`;

    const [result] = await db.query(
      `INSERT INTO cotizaciones 
       (numero_correlativo, cliente_id, usuario_id, tasa_igv_aplicada, 
        subtotal, igv, total, observaciones)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [numero_correlativo, cliente_id, req.usuario.id, tasa,
       subtotal, igv, total, observaciones]
    );
    const cotizacion_id = result.insertId;

    for (const item of detalle) {
      await db.query(
        `INSERT INTO detalle_cotizacion 
         (cotizacion_id, producto_id, descripcion, cantidad, precio_unitario, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [cotizacion_id, item.producto_id || null, item.descripcion, item.cantidad,
         item.precio_unitario, item.subtotal]
      );
    }

    await db.query(
      'INSERT INTO auditoria (usuario_id, accion, detalle) VALUES (?, ?, ?)',
      [req.usuario.id, 'CREAR_COTIZACION',
       `Cotización creada: ${numero_correlativo} — Total: S/ ${total}`]
    );
    res.status(201).json({
      mensaje: 'Cotización creada correctamente',
      cotizacion_id,
      numero_correlativo,
      subtotal,
      igv,
      total,
    });
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

// Editar cotización
const update = async (req, res) => {
  const { cliente_id, detalle, observaciones } = req.body;
  const { id } = req.params;

  try {
    const [existe] = await db.query(
      'SELECT * FROM cotizaciones WHERE id = ?', [id]
    );
    if (existe.length === 0) {
      return res.status(404).json({ mensaje: 'Cotización no encontrada' });
    }
    if (existe[0].estado === 'Aprobada') {
      return res.status(400).json({
        mensaje: 'No se puede editar una cotización aprobada'
      });
    }

    await db.query(
      'UPDATE cotizaciones SET estado = "Reemplazada" WHERE id = ?', [id]
    );

    req.body.cliente_id    = cliente_id;
    req.body.detalle       = detalle;
    req.body.observaciones = observaciones;
    return create(req, res);
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

// Cambiar estado de cotización (y, si se aprueba, descontar stock + generar boleta)
const changeEstado = async (req, res) => {
  const { estado } = req.body;
  const { id }     = req.params;
  const estadosValidos = ['Pendiente', 'Enviada', 'Aprobada', 'Rechazada'];

  if (!estadosValidos.includes(estado)) {
    return res.status(400).json({ mensaje: 'Estado inválido' });
  }

  const conn = await db.getConnection();
  try {
    let comprobante_id = null;
    await conn.beginTransaction();

    const [existe] = await conn.query(
      'SELECT * FROM cotizaciones WHERE id = ? FOR UPDATE', [id]
    );
    if (existe.length === 0) {
      await conn.rollback();
      return res.status(404).json({ mensaje: 'Cotización no encontrada' });
    }
    if (existe[0].estado === 'Aprobada') {
      await conn.rollback();
      return res.status(400).json({ mensaje: 'No se puede retroceder el estado de una cotización aprobada' });
    }

    // ── Si se está APROBANDO: descontar stock y generar comprobante ──
    if (estado === 'Aprobada') {
      const [detalle] = await conn.query(
        `SELECT dc.*, p.codigo, p.unidad_medida
         FROM detalle_cotizacion dc
         LEFT JOIN productos p ON dc.producto_id = p.id
         WHERE dc.cotizacion_id = ?`, [id]
      );

      // Validar stock suficiente para todos los ítems con producto asociado
      for (const item of detalle) {
        if (!item.producto_id) continue; // ítems de texto libre (cotizaciones antiguas) no afectan stock
        const [inv] = await conn.query(
          'SELECT stock_actual FROM inventario WHERE producto_id = ? FOR UPDATE', [item.producto_id]
        );
        if (inv.length === 0 || inv[0].stock_actual < item.cantidad) {
          await conn.rollback();
          return res.status(400).json({
            mensaje: `Stock insuficiente para "${item.descripcion}" (disponible: ${inv[0]?.stock_actual ?? 0}, requerido: ${item.cantidad})`
          });
        }
      }

      // Descontar stock + registrar movimiento por cada ítem
      for (const item of detalle) {
        if (!item.producto_id) continue;
        await conn.query(
          'UPDATE inventario SET stock_actual = stock_actual - ? WHERE producto_id = ?',
          [item.cantidad, item.producto_id]
        );
        await conn.query(
          `INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, motivo, cotizacion_id, usuario_id)
           VALUES (?, 'salida', ?, 'Cotización aprobada', ?, ?)`,
          [item.producto_id, item.cantidad, id, req.usuario.id]
        );
      }

      // Generar comprobante de venta (boleta)
      const [lastComp] = await conn.query(
        'SELECT numero_correlativo FROM comprobante_venta ORDER BY id DESC LIMIT 1'
      );
      let numComp = 1;
      if (lastComp.length > 0) {
        numComp = parseInt(lastComp[0].numero_correlativo.split('-')[1]) + 1;
      }
      const numero_correlativo = `B001-${String(numComp).padStart(8, '0')}`;

      const [comp] = await conn.query(
        `INSERT INTO comprobante_venta
         (numero_correlativo, cotizacion_id, cliente_id, usuario_id, subtotal, igv, total)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [numero_correlativo, id, existe[0].cliente_id, req.usuario.id,
         existe[0].subtotal, existe[0].igv, existe[0].total]
      );
      comprobante_id = comp.insertId;

      for (const item of detalle) {
        await conn.query(
          `INSERT INTO detalle_comprobante
           (comprobante_id, producto_id, codigo, unidad_medida, descripcion, cantidad, precio_unitario, subtotal)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [comprobante_id, item.producto_id, item.codigo || null, item.unidad_medida || 'UNIDAD',
           item.descripcion, item.cantidad, item.precio_unitario, item.subtotal]
        );
      }

      await conn.query(
        'INSERT INTO auditoria (usuario_id, accion, detalle) VALUES (?, ?, ?)',
        [req.usuario.id, 'GENERAR_COMPROBANTE', `Comprobante ${numero_correlativo} generado desde cotización ID ${id}`]
      );
    }

    // Actualiza el estado de la cotización
    await conn.query('UPDATE cotizaciones SET estado = ? WHERE id = ?', [estado, id]);

    await conn.query(
      'INSERT INTO auditoria (usuario_id, accion, detalle) VALUES (?, ?, ?)',
      [req.usuario.id, 'CAMBIAR_ESTADO_COTIZACION', `Cotización ID: ${id} → estado: ${estado}`]
    );

    await conn.commit();
    res.json({
      mensaje: `Estado actualizado a: ${estado}`,
      comprobante_id: estado === 'Aprobada' ? comprobante_id : null
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  } finally {
    conn.release();
  }
};

// ── Generar PDF PROFESIONAL ───────────────────────────────────────────────────
const generarPDF = async (req, res) => {
  try {
    const [cot] = await db.query(
      `SELECT c.*, 
              cl.razon_social, cl.nombre AS cliente_nombre,
              cl.ruc, cl.telefono AS cliente_telefono, cl.email AS cliente_email,
              u.nombre AS vendedor_nombre, u.apellido AS vendedor_apellido
       FROM cotizaciones c
       INNER JOIN clientes cl ON c.cliente_id = cl.id
       INNER JOIN usuarios u  ON c.usuario_id  = u.id
       WHERE c.id = ?`,
      [req.params.id]
    );
    if (cot.length === 0) {
      return res.status(404).json({ mensaje: 'Cotización no encontrada' });
    }

    const [detalle] = await db.query(
      'SELECT * FROM detalle_cotizacion WHERE cotizacion_id = ?',
      [req.params.id]
    );

    const data = { ...cot[0], detalle };
    const doc  = new PDFKit({ margin: 0, size: 'A4' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition',
      `attachment; filename="${data.numero_correlativo}.pdf"`);
    doc.pipe(res);

    const W = 595;

    // ── Header azul navy ──────────────────────────────────
    doc.rect(0, 0, W, 115).fill('#1A2F5A');
    doc.rect(0, 115, W, 5).fill('#E8531A');

    // Logo
    const logoPath = require('path').join(__dirname, '../../Logo_Wiros.png');
    try {
      doc.image(logoPath, 8, 5, { width: 105, height: 105 });
    } catch(e) {}

    // Nombre empresa — desplazado a la derecha del logo
    doc.fontSize(20).font('Helvetica-Bold')
      .fillColor('#FFFFFF')
      .text('WIROS SERVIDORES E.I.R.L.', 120, 22);

    // Línea naranja bajo el nombre
    doc.rect(120, 48, 180, 3).fill('#E8531A');

    // Datos empresa
    doc.fontSize(8.5).font('Helvetica')
      .fillColor('#AAC4E8')
      .text('Av. Uruguay Nro. 175, Galería Centro de Lima, Cercado de Lima', 120, 58)
      .text('RUC: 20608726820  |  Lima, Perú', 120, 72);

    // Número cotización (esquina derecha)
    doc.fontSize(9).font('Helvetica-Bold')
       .fillColor('#E8531A')
       .text('COTIZACIÓN', W - 155, 22, { width: 120, align: 'right' });

    doc.fontSize(20).font('Helvetica-Bold')
       .fillColor('#FFFFFF')
       .text(data.numero_correlativo, W - 155, 38, { width: 120, align: 'right' });

    doc.fontSize(8).font('Helvetica')
       .fillColor('#AAC4E8')
       .text(`Fecha: ${new Date(data.fecha).toLocaleDateString('es-PE')}`, W - 155, 68, { width: 120, align: 'right' })
       .text(`Estado: ${data.estado}`, W - 155, 82, { width: 120, align: 'right' });

    // ── Sección cliente y vendedor ────────────────────────
    let y = 130;

    // Card cliente
    doc.rect(30, y, 255, 95).fill('#FFFFFF').stroke('#E2E8F0');
    doc.rect(30, y, 255, 24).fill('#2E5BA8');
    doc.fontSize(9).font('Helvetica-Bold').fillColor('#FFFFFF')
       .text('DATOS DEL CLIENTE', 40, y + 8);

    y += 24;
    const labelX  = 40;
    const valueX  = 120;
    const lineH   = 17;

    const clienteData = [
      ['Razón Social', data.razon_social],
      ['Contacto',     data.cliente_nombre],
      ['RUC',          data.ruc],
      ['Teléfono',     data.cliente_telefono || '—'],
      ['Email',        data.cliente_email    || '—'],
    ];

    clienteData.forEach(([label, value], i) => {
      const ly = y + 8 + i * lineH;
      doc.fontSize(8).font('Helvetica-Bold').fillColor('#1A2F5A')
         .text(label + ':', labelX, ly);
      doc.font('Helvetica').fillColor('#4A5568')
         .text(value, valueX, ly, { width: 155 });
    });

    // Card vendedor
    y = 130;
    doc.rect(300, y, 265, 95).fill('#FFFFFF').stroke('#E2E8F0');
    doc.rect(300, y, 265, 24).fill('#E8531A');
    doc.fontSize(9).font('Helvetica-Bold').fillColor('#FFFFFF')
       .text('INFORMACIÓN DE EMISIÓN', 310, y + 8);

    y += 24;
    const vendedorData = [
      ['Vendedor',     `${data.vendedor_nombre} ${data.vendedor_apellido}`],
      ['Fecha',        new Date(data.fecha).toLocaleDateString('es-PE')],
      ['Estado',       data.estado],
      ['IGV aplicado', `${(data.tasa_igv_aplicada * 100).toFixed(0)}%`],
    ];

    vendedorData.forEach(([label, value], i) => {
      const ly = y + 8 + i * lineH;
      doc.fontSize(8).font('Helvetica-Bold').fillColor('#1A2F5A')
         .text(label + ':', 310, ly);
      doc.font('Helvetica').fillColor('#4A5568')
         .text(value, 390, ly, { width: 165 });
    });

    // ── Tabla de productos ────────────────────────────────
    y = 240;

    // Header tabla
    doc.rect(30, y, W - 60, 24).fill('#1A2F5A');
    doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#FFFFFF');
    doc.text('DESCRIPCIÓN DEL PRODUCTO / SERVICIO', 40, y + 8, { width: 255 });
    doc.text('CANT.',   300, y + 8, { width: 55,  align: 'center' });
    doc.text('P. UNIT.',358, y + 8, { width: 85,  align: 'right' });
    doc.text('SUBTOTAL',445, y + 8, { width: 105, align: 'right' });
    y += 24;

    // Filas de detalle
    data.detalle.forEach((item, i) => {
      const bg = i % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
      doc.rect(30, y, W - 60, 22).fill(bg).stroke('#E2E8F0');

      doc.fontSize(8.5).font('Helvetica').fillColor('#1A2F5A');
      doc.text(item.descripcion, 40, y + 7, { width: 255 });
      doc.text(String(item.cantidad), 300, y + 7, { width: 55, align: 'center' });
      doc.text(`S/ ${parseFloat(item.precio_unitario).toFixed(2)}`, 358, y + 7, { width: 85, align: 'right' });
      doc.text(`S/ ${parseFloat(item.subtotal).toFixed(2)}`, 445, y + 7, { width: 105, align: 'right' });
      y += 22;
    });

    // Línea separadora
    doc.rect(30, y, W - 60, 1).fill('#E2E8F0');
    y += 12;

    // ── Totales ───────────────────────────────────────────
    doc.rect(350, y, W - 380, 22).fill('#F8FAFC').stroke('#E2E8F0');
    doc.fontSize(9).font('Helvetica').fillColor('#4A5568')
       .text('Subtotal:', 360, y + 7);
    doc.text(`S/ ${parseFloat(data.subtotal).toFixed(2)}`, 445, y + 7, { width: 105, align: 'right' });
    y += 22;

    doc.rect(350, y, W - 380, 22).fill('#F8FAFC').stroke('#E2E8F0');
    doc.fontSize(9).font('Helvetica').fillColor('#4A5568')
       .text(`IGV (${(data.tasa_igv_aplicada * 100).toFixed(0)}%):`, 360, y + 7);
    doc.text(`S/ ${parseFloat(data.igv).toFixed(2)}`, 445, y + 7, { width: 105, align: 'right' });
    y += 22;

    doc.rect(350, y, W - 380, 28).fill('#1A2F5A');
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#FFFFFF')
       .text('TOTAL:', 360, y + 8);
    doc.text(`S/ ${parseFloat(data.total).toFixed(2)}`, 445, y + 8, { width: 105, align: 'right' });
    y += 40;

    // ── Observaciones ─────────────────────────────────────
    if (data.observaciones) {
      doc.rect(30, y, W - 60, 16).fill('#E8531A');
      doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#FFFFFF')
         .text('OBSERVACIONES', 40, y + 4);
      y += 16;
      doc.rect(30, y, W - 60, 36).fill('#FFF3EE').stroke('#E8531A');
      doc.fontSize(8.5).font('Helvetica').fillColor('#1A2F5A')
         .text(data.observaciones, 40, y + 6, { width: W - 80 });
      y += 46;
    }

    // ── Condiciones ───────────────────────────────────────
    y += 10;
    doc.rect(30, y, W - 60, 16).fill('#F0F4F8');
    doc.fontSize(8).font('Helvetica-Bold').fillColor('#1A2F5A')
       .text('CONDICIONES', 40, y + 4);
    y += 16;
    doc.fontSize(7.5).font('Helvetica').fillColor('#64748B')
       .text('• Los precios indicados están expresados en Soles (S/) e incluyen IGV vigente.', 40, y + 4)
       .text('• La presente cotización tiene una validez de 30 días calendario desde su emisión.', 40, y + 16)
       .text('• Para mayor información contactar a Wiros Servidores E.I.R.L.', 40, y + 28);

    // ── Footer ────────────────────────────────────────────
    doc.rect(0, 775, W, 67).fill('#1A2F5A');
    doc.rect(0, 775, W, 4).fill('#E8531A');

    doc.fontSize(10).font('Helvetica-Bold').fillColor('#FFFFFF')
       .text('Gracias por confiar en Wiros Servidores E.I.R.L.', 0, 788, { align: 'center' });
    doc.fontSize(8).font('Helvetica').fillColor('#AAC4E8')
       .text('Av. Uruguay Nro. 175, Galería Centro de Lima  |  RUC: 20608726820  |  Lima, Perú', 0, 806, { align: 'center' });
    doc.fontSize(7.5).font('Helvetica').fillColor('#64748B')
       .text(`Documento generado el ${new Date().toLocaleDateString('es-PE')} — Sistema Web de Gestión de Cotizaciones v1.0.0`, 0, 824, { align: 'center' });

    doc.end();

  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

const enviar = async (req, res) => {
  const { canal, destinatario } = req.body;
  const { id } = req.params;

  if (!canal || !destinatario) {
    return res.status(400).json({ mensaje: 'canal y destinatario son requeridos' });
  }

  try {
    const [existe] = await db.query(
      `SELECT c.*, cl.razon_social, cl.nombre AS cliente_nombre,
              cl.ruc, cl.telefono AS cliente_telefono, cl.email AS cliente_email,
              u.nombre AS vendedor_nombre, u.apellido AS vendedor_apellido
       FROM cotizaciones c
       INNER JOIN clientes cl ON c.cliente_id = cl.id
       INNER JOIN usuarios u  ON c.usuario_id  = u.id
       WHERE c.id = ?`, [id]
    );
    if (existe.length === 0) {
      return res.status(404).json({ mensaje: 'Cotización no encontrada' });
    }

    const [detalle] = await db.query(
      'SELECT * FROM detalle_cotizacion WHERE cotizacion_id = ?', [id]
    );

    const cot = { ...existe[0], detalle };

    // Generar PDF en memoria
    const generarPDFBuffer = () => {
      return new Promise((resolve, reject) => {
        const PDFDocument = require('pdfkit');
        const doc    = new PDFDocument({ margin: 0, size: 'A4' });
        const chunks = [];

        doc.on('data',  chunk => chunks.push(chunk));
        doc.on('end',   ()    => resolve(Buffer.concat(chunks)));
        doc.on('error', err   => reject(err));

        const W = 595;

        // Header
        doc.rect(0, 0, W, 115).fill('#1A2F5A');
        doc.rect(0, 115, W, 5).fill('#E8531A');

        // Logo
        const logoPath = require('path').join(__dirname, '../../Logo_Wiros.png');
        try {
          doc.image(logoPath, 8, 5, { width: 105, height: 105 });
        } catch(e) {}

        // Nombre empresa
        doc.fontSize(20).font('Helvetica-Bold')
          .fillColor('#FFFFFF')
          .text('WIROS SERVIDORES E.I.R.L.', 120, 22);

        // Línea naranja bajo el nombre
        doc.rect(120, 48, 180, 3).fill('#E8531A');

        // Datos empresa
        doc.fontSize(8.5).font('Helvetica')
          .fillColor('#AAC4E8')
          .text('Av. Uruguay Nro. 175, Galería Centro de Lima, Cercado de Lima', 120, 58)
          .text('RUC: 20608726820  |  Lima, Perú', 120, 72);

        // Card cliente
        let y = 130;
        doc.rect(30, y, 255, 95).fill('#FFFFFF').stroke('#E2E8F0');
        doc.rect(30, y, 255, 24).fill('#2E5BA8');
        doc.fontSize(9).font('Helvetica-Bold').fillColor('#FFFFFF')
           .text('DATOS DEL CLIENTE', 40, y + 8);
        y += 24;
        const lineH = 17;
        const clienteData = [
          ['Razón Social', cot.razon_social],
          ['Contacto',     cot.cliente_nombre],
          ['RUC',          cot.ruc],
          ['Teléfono',     cot.cliente_telefono || '—'],
          ['Email',        cot.cliente_email    || '—'],
        ];
        clienteData.forEach(([label, value], i) => {
          const ly = y + 8 + i * lineH;
          doc.fontSize(8).font('Helvetica-Bold').fillColor('#1A2F5A').text(label + ':', 40, ly);
          doc.font('Helvetica').fillColor('#4A5568').text(value, 120, ly, { width: 155 });
        });

        // Card vendedor
        y = 130;
        doc.rect(300, y, 265, 95).fill('#FFFFFF').stroke('#E2E8F0');
        doc.rect(300, y, 265, 24).fill('#E8531A');
        doc.fontSize(9).font('Helvetica-Bold').fillColor('#FFFFFF')
           .text('INFORMACIÓN DE EMISIÓN', 310, y + 8);
        y += 24;
        const vendedorData = [
          ['Vendedor',     `${cot.vendedor_nombre} ${cot.vendedor_apellido}`],
          ['Fecha',        new Date(cot.fecha).toLocaleDateString('es-PE')],
          ['Estado',       cot.estado],
          ['IGV aplicado', '18%'],
        ];
        vendedorData.forEach(([label, value], i) => {
          const ly = y + 8 + i * lineH;
          doc.fontSize(8).font('Helvetica-Bold').fillColor('#1A2F5A').text(label + ':', 310, ly);
          doc.font('Helvetica').fillColor('#4A5568').text(value, 390, ly, { width: 165 });
        });

        // Tabla productos
        y = 240;
        doc.rect(30, y, W - 60, 24).fill('#1A2F5A');
        doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#FFFFFF');
        doc.text('DESCRIPCIÓN DEL PRODUCTO / SERVICIO', 40, y + 8, { width: 255 });
        doc.text('CANT.',   300, y + 8, { width: 55,  align: 'center' });
        doc.text('P. UNIT.',358, y + 8, { width: 85,  align: 'right' });
        doc.text('SUBTOTAL',445, y + 8, { width: 105, align: 'right' });
        y += 24;

        cot.detalle.forEach((item, i) => {
          const bg = i % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
          doc.rect(30, y, W - 60, 22).fill(bg).stroke('#E2E8F0');
          doc.fontSize(8.5).font('Helvetica').fillColor('#1A2F5A');
          doc.text(item.descripcion, 40, y + 7, { width: 255 });
          doc.text(String(item.cantidad), 300, y + 7, { width: 55, align: 'center' });
          doc.text(`S/ ${parseFloat(item.precio_unitario).toFixed(2)}`, 358, y + 7, { width: 85, align: 'right' });
          doc.text(`S/ ${parseFloat(item.subtotal).toFixed(2)}`, 445, y + 7, { width: 105, align: 'right' });
          y += 22;
        });

        // Totales
        y += 12;
        doc.rect(350, y, W - 380, 22).fill('#F8FAFC').stroke('#E2E8F0');
        doc.fontSize(9).font('Helvetica').fillColor('#4A5568')
           .text('Subtotal:', 360, y + 7)
           .text(`S/ ${parseFloat(cot.subtotal).toFixed(2)}`, 445, y + 7, { width: 105, align: 'right' });
        y += 22;
        doc.rect(350, y, W - 380, 22).fill('#F8FAFC').stroke('#E2E8F0');
        doc.fontSize(9).font('Helvetica').fillColor('#4A5568')
           .text('IGV (18%):', 360, y + 7)
           .text(`S/ ${parseFloat(cot.igv).toFixed(2)}`, 445, y + 7, { width: 105, align: 'right' });
        y += 22;
        doc.rect(350, y, W - 380, 28).fill('#1A2F5A');
        doc.fontSize(11).font('Helvetica-Bold').fillColor('#FFFFFF')
           .text('TOTAL:', 360, y + 8)
           .text(`S/ ${parseFloat(cot.total).toFixed(2)}`, 445, y + 8, { width: 105, align: 'right' });

        // Footer
        doc.rect(0, 775, W, 67).fill('#1A2F5A');
        doc.rect(0, 775, W, 4).fill('#E8531A');
        doc.fontSize(10).font('Helvetica-Bold').fillColor('#FFFFFF')
           .text('Gracias por confiar en Wiros Servidores E.I.R.L.', 0, 788, { align: 'center' });
        doc.fontSize(8).font('Helvetica').fillColor('#AAC4E8')
           .text('Av. Uruguay Nro. 175, Galería Centro de Lima  |  RUC: 20608726820  |  Lima, Perú', 0, 806, { align: 'center' });

        doc.end();
      });
    };

    // Envío por email con PDF adjunto
    if (canal === 'email') {
      const nodemailer   = require('nodemailer');
      const pdfBuffer    = await generarPDFBuffer();

      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS,
        },
      });

      await transporter.sendMail({
        from:    `"${process.env.EMAIL_FROM}" <${process.env.EMAIL_USER}>`,
        to:      destinatario,
        subject: `Cotización ${cot.numero_correlativo} — Wiros Servidores E.I.R.L.`,
        html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0; padding: 28px; text-align: left;">
          <p style="color: #333; font-size: 14px; line-height: 1.6; text-align: left;">
           Estimado/a Reciba un cordial saludo de parte del equipo de <strong>Wiros Servidores E.I.R.L.</strong>
          </p>
          <p style="color: #333; font-size: 14px; line-height: 1.6; text-align: left;">
            Le hacemos llegar su cotización.
          </p>
          <p style="color: #333; font-size: 14px; line-height: 1.6; text-align: left;">
            Quedamos a su disposición para cualquier consulta o coordinación adicional.
          </p>
          <br>
          <p style="color: #333; font-size: 14px; margin: 0; text-align: left;">Atentamente,</p>
          <p style="color: #1A2F5A; font-size: 14px; font-weight: bold; margin: 4px 0; text-align: left;">
            ${cot.vendedor_nombre} ${cot.vendedor_apellido}
          </p>
          <p style="color: #555; font-size: 13px; margin: 2px 0; text-align: left;">Wiros Servidores E.I.R.L.</p>
          <p style="color: #555; font-size: 13px; margin: 2px 0; text-align: left;">Av. Uruguay Nro. 175, Galería Centro de Lima</p>
          <p style="color: #555; font-size: 13px; margin: 2px 0; text-align: left;">RUC: 20608726820</p>
        </div>
      `,
        attachments: [
          {
            filename:    `${cot.numero_correlativo}.pdf`,
            content:     pdfBuffer,
            contentType: 'application/pdf',
          },
        ],
      });
    }

    // Registrar envío en BD
    await db.query(
      `INSERT INTO envios (cotizacion_id, usuario_id, canal, destinatario, estado)
       VALUES (?, ?, ?, ?, 'enviado')`,
      [id, req.usuario.id, canal, destinatario]
    );

    // Actualizar estado a Enviada
    await db.query(
      'UPDATE cotizaciones SET estado = "Enviada" WHERE id = ?', [id]
    );

    // Auditoría
    await db.query(
      'INSERT INTO auditoria (usuario_id, accion, detalle) VALUES (?, ?, ?)',
      [req.usuario.id, 'ENVIAR_COTIZACION',
       `Cotización ID: ${id} enviada por ${canal} a ${destinatario}`]
    );

    res.json({ mensaje: `Cotización enviada por ${canal} a ${destinatario}` });
  } catch (err) {
    res.status(500).json({ mensaje: 'Error al enviar', error: err.message });
  }
};

module.exports = { getAll, getById, create, update, changeEstado, generarPDF, enviar };