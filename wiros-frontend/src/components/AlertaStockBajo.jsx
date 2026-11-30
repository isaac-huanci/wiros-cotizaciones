import { FiAlertTriangle } from 'react-icons/fi';

export default function AlertaStockBajo({ productos }) {
  const productosBajos = productos.filter(p => p.stock_actual <= p.stock_minimo);

  if (productosBajos.length === 0) return null;

  return (
    <div style={{
      background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: 8,
      padding: '12px 16px', marginBottom: 20, display: 'flex', gap: 10, alignItems: 'flex-start'
    }}>
      <FiAlertTriangle style={{ color: '#DC2626', flexShrink: 0, marginTop: 2 }} />
      <div>
        <strong style={{ color: '#991B1B', fontSize: 13.5 }}>
          {productosBajos.length} producto{productosBajos.length > 1 ? 's' : ''} con stock bajo
        </strong>
        <ul style={{ margin: '6px 0 0', paddingLeft: 18, color: '#B91C1C', fontSize: 13 }}>
          {productosBajos.map(p => (
            <li key={p.id}>
              {p.nombre} — quedan <strong>{p.stock_actual}</strong> (mínimo: {p.stock_minimo})
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}