// ============================================================
// CONTROLLER DE COMPROBANTES DE VENTA
// Wiros Servidores E.I.R.L.
// ============================================================
const db      = require('../config/db');
const PDFKit  = require('pdfkit');

const getAll = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT cv.*, cl.razon_social, u.nombre AS vendedor_nombre, u.apellido AS vendedor_apellido,
             c.numero_correlativo AS cotizacion_correlativo
      FROM comprobante_venta cv
      INNER JOIN clientes cl ON cv.cliente_id = cl.id
      INNER JOIN usuarios u  ON cv.usuario_id  = u.id
      INNER JOIN cotizaciones c ON cv.cotizacion_id = c.id
      ORDER BY cv.fecha DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

// ── Convertir monto a letras (formato boleta peruana) ────────────────────
function montoEnLetras(monto) {
  const UNIDADES  = ['', 'UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
  const ESPECIALES = ['DIEZ','ONCE','DOCE','TRECE','CATORCE','QUINCE','DIECISEIS','DIECISIETE','DIECIOCHO','DIECINUEVE'];
  const DECENAS   = ['', '', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
  const CENTENAS  = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];

  const decenasALetras = (n) => {
    if (n < 10) return UNIDADES[n];
    if (n < 20) return ESPECIALES[n - 10];
    const d = Math.floor(n / 10), u = n % 10;
    if (u === 0) return DECENAS[d];
    if (d === 2) return 'VEINTI' + UNIDADES[u];
    return DECENAS[d] + ' Y ' + UNIDADES[u];
  };
  const centenasALetras = (n) => {
    if (n === 100) return 'CIEN';
    const c = Math.floor(n / 100), resto = n % 100;
    let str = CENTENAS[c];
    if (resto > 0) str += (str ? ' ' : '') + decenasALetras(resto);
    return str.trim();
  };
  const seccion = (n) => (n < 100 ? decenasALetras(n) : centenasALetras(n));

  const numeroToWords = (n) => {
    if (n === 0) return 'CERO';
    const miles = Math.floor(n / 1000);
    const resto = n % 1000;
    let str = '';
    if (miles > 0) str += (miles === 1 ? 'MIL' : seccion(miles) + ' MIL');
    if (resto > 0) str += (str ? ' ' : '') + seccion(resto);
    return str.trim();
  };

  const entero   = Math.floor(monto);
  const centavos = Math.round((monto - entero) * 100);
  const letras   = entero === 0 ? 'CERO' : numeroToWords(entero);
  return `${letras} CON ${String(centavos).padStart(2, '0')}/100 SOLES`;
}

// ── Generar PDF tipo BOLETA (ticket angosto) ──────────────────────────────
const generarPDF = async (req, res) => {
  try {
    const [comp] = await db.query(
      `SELECT cv.*,
              cl.razon_social, cl.nombre AS cliente_nombre, cl.ruc,
              u.nombre AS vendedor_nombre, u.apellido AS vendedor_apellido,
              c.numero_correlativo AS cotizacion_correlativo, c.observaciones
       FROM comprobante_venta cv
       INNER JOIN clientes cl    ON cv.cliente_id   = cl.id
       INNER JOIN usuarios u     ON cv.usuario_id   = u.id
       INNER JOIN cotizaciones c ON cv.cotizacion_id = c.id
       WHERE cv.id = ?`,
      [req.params.id]
    );
    if (comp.length === 0) return res.status(404).json({ mensaje: 'Boleta no encontrada' });

    const [detalle] = await db.query(
      'SELECT * FROM detalle_comprobante WHERE comprobante_id = ?', [req.params.id]
    );

    const data = { ...comp[0], detalle };

    // Alto dinámico según cantidad de ítems (cada ítem ocupa ~32pt: cantidad+descripción)
    const W = 226; // ~80mm, ancho típico de boleta/ticket
    const H = 430 + data.detalle.length * 32;
    const doc = new PDFKit({ margin: 0, size: [W, H] });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${data.numero_correlativo}.pdf"`);
    doc.pipe(res);

    let y = 12;
    const CX = W / 2;

    // Logo
    const logoPath = require('path').join(__dirname, '../../Logo_Wiros.png');
    try { doc.image(logoPath, CX - 24, y, { width: 48, height: 48 }); y += 54; } catch (e) {}

    doc.fontSize(9).font('Helvetica-Bold').fillColor('#1A2F5A')
       .text('WIROS SERVIDORES E.I.R.L.', 10, y, { width: W - 20, align: 'center' });
    y += 12;
    doc.fontSize(7).font('Helvetica-Bold').fillColor('#4A5568')
       .text('RUC: 20608726820', 10, y, { width: W - 20, align: 'center' });
    y += 10;
    doc.fontSize(6.5).font('Helvetica').fillColor('#64748B')
       .text('Av. Uruguay Nro. 175, Cercado de Lima', 10, y, { width: W - 20, align: 'center' });
    y += 9;

    doc.text('Telf: 999 999 999', 10, y, { width: W - 20, align: 'center' });
    y += 14;

    // Línea separadora
    doc.moveTo(10, y).lineTo(W - 10, y).strokeColor('#CBD5E1').stroke();
    y += 10;

    doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#1A2F5A')
       .text('BOLETA DE VENTA', 10, y, { width: W - 20, align: 'center' });
    y += 11;
    doc.fontSize(9).font('Helvetica-Bold').fillColor('#E8531A')
       .text(data.numero_correlativo, 10, y, { width: W - 20, align: 'center' });
    y += 16;

    // Datos cliente
    doc.fontSize(7).font('Helvetica-Bold').fillColor('#1A2F5A')
       .text(data.razon_social || data.cliente_nombre, 10, y, { width: W - 20, align: 'center' });
    y += 10;
    doc.fontSize(6.5).font('Helvetica').fillColor('#4A5568')
       .text(`RUC: ${data.ruc}`, 10, y, { width: W - 20, align: 'center' });
    y += 12;

    const fechaObj = new Date(data.fecha);
    doc.fontSize(6.5).font('Helvetica').fillColor('#4A5568')
       .text(`FECHA: ${fechaObj.toLocaleDateString('es-PE')}   HORA: ${fechaObj.toLocaleTimeString('es-PE', { hour: '2-digit', minute:'2-digit' })}`,
         10, y, { width: W - 20, align: 'center' });
    y += 14;

    doc.moveTo(10, y).lineTo(W - 10, y).strokeColor('#CBD5E1').stroke();
    y += 8;

    // Encabezado tabla
    doc.fontSize(6.5).font('Helvetica-Bold').fillColor('#1A2F5A');
    doc.text('CANT', 10, y, { width: 24 });
    doc.text('U.M', 34, y, { width: 30 });
    doc.text('P.UNIT', 130, y, { width: 40, align: 'right' });
    doc.text('TOTAL', 170, y, { width: 46, align: 'right' });
    y += 10;
    doc.text('DESCRIPCIÓN', 10, y, { width: W - 20 });
    y += 10;
    doc.moveTo(10, y).lineTo(W - 10, y).strokeColor('#CBD5E1').stroke();
    y += 6;

    // Filas
    doc.font('Helvetica').fillColor('#1A2F5A');
    data.detalle.forEach(item => {
      doc.fontSize(6.5);
      doc.text(String(item.cantidad), 10, y, { width: 24 });

      doc.text('UNIDAD', 34, y, { width: 90 });


      doc.text(parseFloat(item.precio_unitario).toFixed(2), 130, y, { width: 40, align: 'right' });
      doc.text(parseFloat(item.subtotal).toFixed(2), 170, y, { width: 46, align: 'right' });
      y += 9;
      if (item.codigo) {
        doc.fontSize(6).fillColor('#94A3B8').text(`Cod: ${item.codigo}`, 10, y, { width: W - 20 });
        y += 8;
      }
      doc.fontSize(6.5).fillColor('#1A2F5A')
         .text(item.descripcion, 10, y, { width: W - 20 });
      y += 13;
    });

    doc.moveTo(10, y).lineTo(W - 10, y).strokeColor('#CBD5E1').stroke();
    y += 8;

    // Totales
    doc.fontSize(7).font('Helvetica-Bold').fillColor('#4A5568');
    doc.text('TOTAL GRAVADO (S/)', 10, y, { width: 130 });
    doc.text(parseFloat(data.subtotal).toFixed(2), 150, y, { width: 66, align: 'right' });
    y += 11;
    doc.text('I.G.V (S/)', 10, y, { width: 130 });
    doc.text(parseFloat(data.igv).toFixed(2), 150, y, { width: 66, align: 'right' });
    y += 14;

    doc.fontSize(11).font('Helvetica-Bold').fillColor('#1A2F5A');
    doc.text('TOTAL (S/)', 10, y, { width: 100 });
    doc.text(parseFloat(data.total).toFixed(2), 130, y, { width: 86, align: 'right' });
    y += 20;

    doc.moveTo(10, y).lineTo(W - 10, y).strokeColor('#CBD5E1').stroke();
    y += 8;

    doc.fontSize(6.5).font('Helvetica-Bold').fillColor('#1A2F5A')
       .text('SON: ' + montoEnLetras(parseFloat(data.total)), 10, y, { width: W - 20 });
    y += doc.heightOfString('SON: ' + montoEnLetras(parseFloat(data.total)), { width: W - 20 }) + 6;

    doc.fontSize(6.5).font('Helvetica').fillColor('#4A5568')
       .text(`FORMA DE PAGO: ${data.forma_pago}`, 10, y, { width: W - 20 });
    y += 9;
    doc.text(`COND. VENTA: ${data.cond_venta}`, 10, y, { width: W - 20 });
    y += 9;

    if (data.observaciones) {
      doc.text(`OBSERVACIONES: ${data.observaciones}`, 10, y, { width: W - 20 });
      y += doc.heightOfString(`OBSERVACIONES: ${data.observaciones}`, { width: W - 20 }) + 4;
    }

    y += 8;
    doc.moveTo(10, y).lineTo(W - 10, y).strokeColor('#CBD5E1').stroke();
    y += 10;

    doc.fontSize(6).font('Helvetica').fillColor('#94A3B8')
       .text('Documento interno de venta — Sistema de Gestión de Cotizaciones', 10, y, { width: W - 20, align: 'center' });
    y += 8;
    doc.text(`Generado: ${new Date().toLocaleString('es-PE')}`, 10, y, { width: W - 20, align: 'center' });

    doc.end();
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

module.exports = { getAll, generarPDF };
