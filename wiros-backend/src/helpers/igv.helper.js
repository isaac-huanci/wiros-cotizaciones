// ============================================================
// HELPER — CÁLCULO IGV VIGENTE
// Wiros Servidores E.I.R.L.
// ============================================================

/**
 * Calcula IGV y total de una lista de items
 * @param {Array} detalle - [{cantidad, precio_unitario}]
 * @param {Number} tasa - tasa IGV (ej: 0.18)
 * @returns {Object} { subtotal, igv, total }
 */
const calcularTotales = (detalle, tasa) => {
  const subtotal = detalle.reduce((acc, item) => {
    return acc + (item.cantidad * item.precio_unitario);
  }, 0);

  const igv   = parseFloat((subtotal * tasa).toFixed(2));
  const total = parseFloat((subtotal + igv).toFixed(2));

  return {
    subtotal: parseFloat(subtotal.toFixed(2)),
    igv,
    total,
  };
};

/**
 * Genera número correlativo siguiente
 * @param {String} ultimo - último correlativo (ej: "COT-005")
 * @returns {String} nuevo correlativo (ej: "COT-006")
 */
const generarCorrelativo = (ultimo) => {
  if (!ultimo) return 'COT-001';
  const num = parseInt(ultimo.replace('COT-', '')) + 1;
  return `COT-${String(num).padStart(3, '0')}`;
};

module.exports = { calcularTotales, generarCorrelativo };