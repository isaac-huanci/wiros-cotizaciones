// ============================================================
// CONTROLLER DE REPORTES
// Solo ADMINISTRADOR — Wiros Servidores E.I.R.L.
// ============================================================
const db     = require('../config/db');
const PDFKit = require('pdfkit');

// Obtener reporte en JSON
const getReporte = async (req, res) => {
  try {
    const { fecha_inicio, fecha_fin, usuario_id, estado } = req.query;

    let query = `
      SELECT c.numero_correlativo, c.fecha, c.estado,
             c.subtotal, c.igv, c.total,
             cl.razon_social, cl.ruc,
             u.nombre AS vendedor_nombre, u.apellido AS vendedor_apellido
      FROM cotizaciones c
      INNER JOIN clientes cl ON c.cliente_id = cl.id
      INNER JOIN usuarios u  ON c.usuario_id  = u.id
      WHERE 1=1
    `;
    const params = [];

    if (fecha_inicio) { query += ' AND c.fecha >= ?';     params.push(fecha_inicio); }
    if (fecha_fin)    { query += ' AND c.fecha <= ?';     params.push(fecha_fin); }
    if (usuario_id)   { query += ' AND c.usuario_id = ?'; params.push(usuario_id); }
    if (estado)       { query += ' AND c.estado = ?';     params.push(estado); }

    query += ' ORDER BY c.fecha DESC';

    const [rows] = await db.query(query, params);
    res.json({ total: rows.length, cotizaciones: rows });
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

// Exportar reporte PDF PROFESIONAL
const exportarPDF = async (req, res) => {
  try {
    const { fecha_inicio, fecha_fin, usuario_id, estado } = req.query;

    let query = `
      SELECT c.numero_correlativo, c.fecha, c.estado,
             c.subtotal, c.igv, c.total,
             cl.razon_social, cl.ruc,
             u.nombre AS vendedor_nombre, u.apellido AS vendedor_apellido
      FROM cotizaciones c
      INNER JOIN clientes cl ON c.cliente_id = cl.id
      INNER JOIN usuarios u  ON c.usuario_id  = u.id
      WHERE 1=1
    `;
    const params = [];

    if (fecha_inicio) { query += ' AND DATE(c.fecha) >= ?'; params.push(fecha_inicio); }
    if (fecha_fin)    { query += ' AND DATE(c.fecha) <= ?'; params.push(fecha_fin); }

    if (usuario_id)   { query += ' AND c.usuario_id = ?'; params.push(usuario_id); }
    if (estado)       { query += ' AND c.estado = ?';     params.push(estado); }

    query += ' ORDER BY c.fecha DESC';

    const [rows] = await db.query(query, params);

    // Calcular resumen
    const totalGeneral  = rows.reduce((acc, r) => acc + parseFloat(r.total), 0);
    const totalIGV      = rows.reduce((acc, r) => acc + parseFloat(r.igv), 0);
    const totalSubtotal = rows.reduce((acc, r) => acc + parseFloat(r.subtotal), 0);
    const aprobadas     = rows.filter(r => r.estado === 'Aprobada').length;
    const rechazadas    = rows.filter(r => r.estado === 'Rechazada').length;
    const pendientes    = rows.filter(r => r.estado === 'Pendiente').length;
    const enviadas      = rows.filter(r => r.estado === 'Enviada').length;

    const doc = new PDFKit({ margin: 0, size: 'A4' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="reporte_cotizaciones.pdf"');
    doc.pipe(res);

    const W = 595;

    // ── Header ────────────────────────────────────────────
    doc.rect(0, 0, W, 110).fill('#1A2F5A');
    doc.rect(0, 110, W, 5).fill('#E8531A');

    doc.fontSize(20).font('Helvetica-Bold')
       .fillColor('#FFFFFF')
       .text('WIROS SERVIDORES E.I.R.L.', 40, 20);

    doc.rect(40, 48, 160, 3).fill('#E8531A');

    doc.fontSize(8.5).font('Helvetica').fillColor('#AAC4E8')
       .text('Av. Uruguay Nro. 175, Galería Centro de Lima, Cercado de Lima', 40, 58)
       .text('RUC: 20608726820  |  Lima, Perú', 40, 72);

    // Título reporte (derecha)
    doc.fontSize(9).font('Helvetica-Bold').fillColor('#E8531A')
       .text('REPORTE DE', W - 155, 20, { width: 120, align: 'right' });
    doc.fontSize(14).font('Helvetica-Bold').fillColor('#FFFFFF')
       .text('COTIZACIONES', W - 155, 36, { width: 120, align: 'right' });
    doc.fontSize(8).font('Helvetica').fillColor('#AAC4E8')
       .text(`Generado: ${new Date().toLocaleDateString('es-PE')}`, W - 155, 62, { width: 120, align: 'right' })
       .text(`Total registros: ${rows.length}`, W - 155, 76, { width: 120, align: 'right' });

    // ── Filtros aplicados ─────────────────────────────────
    let y = 125;
    doc.rect(30, y, W - 60, 22).fill('#F0F4F8').stroke('#E2E8F0');
    doc.fontSize(8).font('Helvetica-Bold').fillColor('#1A2F5A')
       .text('FILTROS APLICADOS:', 40, y + 7);

    const filtroTexto = [
      fecha_inicio ? `Desde: ${fecha_inicio}` : null,
      fecha_fin    ? `Hasta: ${fecha_fin}`    : null,
      estado       ? `Estado: ${estado}`      : null,
    ].filter(Boolean).join('   |   ') || 'Sin filtros — mostrando todos los registros';

    doc.font('Helvetica').fillColor('#4A5568')
       .text(filtroTexto, 145, y + 7, { width: W - 175 });

    // ── Cards de resumen ──────────────────────────────────
    y += 32;
    const cards = [
      { label: 'Total',      value: rows.length,  color: '#2E5BA8', bg: '#EBF3FB' },
      { label: 'Aprobadas',  value: aprobadas,    color: '#16A34A', bg: '#F0FBF4' },
      { label: 'Rechazadas', value: rechazadas,   color: '#DC2626', bg: '#FEE2E2' },
      { label: 'Pendientes', value: pendientes,   color: '#E8531A', bg: '#FFF3EE' },
      { label: 'Enviadas',   value: enviadas,     color: '#1A2F5A', bg: '#F0F4F8' },
    ];

    const cardW = (W - 60) / cards.length;
    cards.forEach((card, i) => {
      const cx = 30 + i * cardW;
      doc.rect(cx, y, cardW - 4, 52).fill(card.bg).stroke(card.color);
      doc.rect(cx, y, cardW - 4, 4).fill(card.color);
      doc.fontSize(20).font('Helvetica-Bold').fillColor(card.color)
         .text(String(card.value), cx, y + 14, { width: cardW - 4, align: 'center' });
      doc.fontSize(7.5).font('Helvetica').fillColor('#4A5568')
         .text(card.label, cx, y + 38, { width: cardW - 4, align: 'center' });
    });

    // ── Tabla de cotizaciones ─────────────────────────────
    y += 62;

    // Header tabla
    doc.rect(30, y, W - 60, 22).fill('#1A2F5A');
    doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#FFFFFF');
    doc.text('N° COT.',   38,  y + 7, { width: 55 });
    doc.text('FECHA',     96,  y + 7, { width: 58 });
    doc.text('CLIENTE',   157, y + 7, { width: 110 });
    doc.text('VENDEDOR',  270, y + 7, { width: 95 });
    doc.text('ESTADO',    368, y + 7, { width: 60 });
    doc.text('SUBTOTAL',  430, y + 7, { width: 60, align: 'right' });
    doc.text('TOTAL',     492, y + 7, { width: 63, align: 'right' });
    y += 22;

    // Filas
    rows.forEach((row, i) => {
      const bg = i % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
      doc.rect(30, y, W - 60, 20).fill(bg).stroke('#E2E8F0');

      // Color del estado
      const estadoColors = {
        'Aprobada':   '#16A34A',
        'Rechazada':  '#DC2626',
        'Pendiente':  '#E8531A',
        'Enviada':    '#2E5BA8',
        'Reemplazada':'#94A3B8',
      };
      const estadoColor = estadoColors[row.estado] || '#1A2F5A';

      doc.fontSize(7.5).font('Helvetica').fillColor('#1A2F5A');
      doc.text(row.numero_correlativo,  38,  y + 6, { width: 55 });
      doc.text(new Date(row.fecha).toLocaleDateString('es-PE'), 96, y + 6, { width: 58 });
      doc.text(row.razon_social,        157, y + 6, { width: 110 });
      doc.text(`${row.vendedor_nombre} ${row.vendedor_apellido}`, 270, y + 6, { width: 95 });

      // Badge estado
      doc.fontSize(7).font('Helvetica-Bold').fillColor(estadoColor)
         .text(row.estado, 368, y + 6, { width: 60 });

      doc.fontSize(7.5).font('Helvetica').fillColor('#1A2F5A');
      doc.text(`S/ ${parseFloat(row.subtotal).toFixed(2)}`, 430, y + 6, { width: 60, align: 'right' });
      doc.font('Helvetica-Bold')
         .text(`S/ ${parseFloat(row.total).toFixed(2)}`, 492, y + 6, { width: 63, align: 'right' });

      y += 20;

      // Nueva página si se llena
      if (y > 720) {
        doc.addPage({ margin: 0 });
        y = 30;
      }
    });

    // ── Totales finales ───────────────────────────────────
    y += 8;

    // Subtotal general
    doc.rect(350, y, W - 380, 20).fill('#F8FAFC').stroke('#E2E8F0');
    doc.fontSize(8).font('Helvetica').fillColor('#4A5568')
       .text('Subtotal general:', 360, y + 6);
    doc.text(`S/ ${totalSubtotal.toFixed(2)}`, 492, y + 6, { width: 63, align: 'right' });
    y += 20;

    // IGV total
    doc.rect(350, y, W - 380, 20).fill('#F8FAFC').stroke('#E2E8F0');
    doc.fontSize(8).font('Helvetica').fillColor('#4A5568')
       .text('IGV total:', 360, y + 6);
    doc.text(`S/ ${totalIGV.toFixed(2)}`, 492, y + 6, { width: 63, align: 'right' });
    y += 20;

    // Total general
    doc.rect(350, y, W - 380, 26).fill('#1A2F5A');
    doc.fontSize(10).font('Helvetica-Bold').fillColor('#FFFFFF')
       .text('TOTAL GENERAL:', 360, y + 8);
    doc.text(`S/ ${totalGeneral.toFixed(2)}`, 492, y + 8, { width: 63, align: 'right' });
    y += 36;

    // ── Firma ─────────────────────────────────────────────
    y += 20;
    doc.rect(30, y, 160, 1).fill('#1A2F5A');
    doc.fontSize(8).font('Helvetica').fillColor('#1A2F5A')
       .text('Administrador del Sistema', 30, y + 5, { width: 160, align: 'center' });
    doc.text('Wiros Servidores E.I.R.L.', 30, y + 18, { width: 160, align: 'center' });

    // ── Footer ────────────────────────────────────────────
    doc.rect(0, 775, W, 67).fill('#1A2F5A');
    doc.rect(0, 775, W, 4).fill('#E8531A');

    doc.fontSize(9).font('Helvetica-Bold').fillColor('#FFFFFF')
       .text('Wiros Servidores E.I.R.L. — Reporte de Cotizaciones', 0, 788, { align: 'center' });
    doc.fontSize(8).font('Helvetica').fillColor('#AAC4E8')
       .text('Av. Uruguay Nro. 175, Galería Centro de Lima  |  RUC: 20608726820  |  Lima, Perú', 0, 806, { align: 'center' });
    doc.fontSize(7.5).font('Helvetica').fillColor('#64748B')
       .text(`Documento generado el ${new Date().toLocaleDateString('es-PE')} — Sistema Web de Gestión de Cotizaciones v1.0.0`, 0, 824, { align: 'center' });

    doc.end();

  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

module.exports = { getReporte, exportarPDF };