// ============================================================
// APP PRINCIPAL — WIROS SERVIDORES E.I.R.L.
// Sistema Web de Gestión de Cotizaciones
// ============================================================
const express = require('express');
const cors    = require('cors');
const path    = require('path');
require('dotenv').config();

const app = express();

// ── Middlewares globales ──────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Archivos estáticos (fotos de perfil) ─────────────────────
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// ── Rutas ─────────────────────────────────────────────────────
app.use('/api/auth',         require('./routes/auth.routes'));
app.use('/api/usuarios',     require('./routes/usuarios.routes'));
app.use('/api/clientes',     require('./routes/clientes.routes'));
app.use('/api/cotizaciones', require('./routes/cotizaciones.routes'));
app.use('/api/reportes',     require('./routes/reportes.routes'));
app.use('/api/dashboard',    require('./routes/dashboard.routes'));


app.use('/api/productos',    require('./routes/productos.routes'));

app.use('/api/comprobantes', require('./routes/comprobantes.routes'));

// ── Ruta base ─────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    mensaje: '🖥️ Wiros Servidores E.I.R.L. — API REST funcionando',
    version: '1.0.0',
    fecha:   new Date().toISOString(),
  });
});

// ── Ruta no encontrada ────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ mensaje: 'Ruta no encontrada' });
});

// ── Iniciar servidor ──────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
});

module.exports = app;