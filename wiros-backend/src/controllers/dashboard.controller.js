// ============================================================
// CONTROLLER DE DASHBOARD
// Solo ADMINISTRADOR
// ============================================================
const db = require('../config/db');

const getResumen = async (req, res) => {
  try {
    // Total por estado
    const [porEstado] = await db.query(
      `SELECT estado, COUNT(*) AS total, SUM(total) AS monto_total
       FROM cotizaciones
       GROUP BY estado`
    );

    // Total general
    const [general] = await db.query(
      `SELECT COUNT(*) AS total_cotizaciones,
              SUM(total) AS monto_total,
              SUM(CASE WHEN estado='Aprobada'   THEN 1 ELSE 0 END) AS aprobadas,
              SUM(CASE WHEN estado='Rechazada'  THEN 1 ELSE 0 END) AS rechazadas,
              SUM(CASE WHEN estado='Pendiente'  THEN 1 ELSE 0 END) AS pendientes,
              SUM(CASE WHEN estado='Enviada'    THEN 1 ELSE 0 END) AS enviadas
       FROM cotizaciones`
    );

    // Cotizaciones por vendedor
    const [porVendedor] = await db.query(
      `SELECT u.nombre, u.apellido, COUNT(c.id) AS total,
              SUM(c.total) AS monto_total
       FROM cotizaciones c
       INNER JOIN usuarios u ON c.usuario_id = u.id
       GROUP BY c.usuario_id
       ORDER BY total DESC`
    );

    // Últimas 5 cotizaciones
    const [ultimas] = await db.query(
      `SELECT c.numero_correlativo, c.fecha, c.estado, c.total,
              cl.razon_social, u.nombre AS vendedor
       FROM cotizaciones c
       INNER JOIN clientes cl ON c.cliente_id = cl.id
       INNER JOIN usuarios u  ON c.usuario_id  = u.id
       ORDER BY c.fecha DESC LIMIT 5`
    );

    res.json({
      general:     general[0],
      por_estado:  porEstado,
      por_vendedor: porVendedor,
      ultimas,
    });
  } catch (err) {
    res.status(500).json({ mensaje: 'Error del servidor', error: err.message });
  }
};

module.exports = { getResumen };