import { useEffect, useState } from 'react';
import api from '../../services/api';
import { FiFileText, FiCheckCircle, FiXCircle, FiClock } from 'react-icons/fi';
import AlertaStockBajo from '../../components/AlertaStockBajo';
import './Dashboard.css';

export default function Dashboard() {
  const [resumen,   setResumen]   = useState(null);
  const [productos, setProductos] = useState([]);
  const [loading,   setLoading]   = useState(true);

  useEffect(() => {
    api.get('/dashboard')
      .then(({ data }) => setResumen(data))
      .catch(console.error)
      .finally(() => setLoading(false));

    api.get('/productos')
      .then(({ data }) => setProductos(data))
      .catch(console.error);
  }, []);

  if (loading) return <div className="loading">Cargando dashboard...</div>;

  const g = resumen?.general || {};

  return (
    <div className="dashboard">
      <h1 className="page-title">Dashboard</h1>
      <p className="page-subtitle">Resumen de cotizaciones — Wiros Servidores E.I.R.L.</p>

      <AlertaStockBajo productos={productos} />

      <div className="cards-grid">
        <div className="card card-blue">
          <FiFileText size={28} />
          <div>
            <h3>{g.total_cotizaciones || 0}</h3>
            <p>Total emitidas</p>
          </div>
        </div>
        <div className="card card-green">
          <FiCheckCircle size={28} />
          <div>
            <h3>{g.aprobadas || 0}</h3>
            <p>Aprobadas</p>
          </div>
        </div>
        <div className="card card-red">
          <FiXCircle size={28} />
          <div>
            <h3>{g.rechazadas || 0}</h3>
            <p>Rechazadas</p>
          </div>
        </div>
        <div className="card card-orange">
          <FiClock size={28} />
          <div>
            <h3>{g.pendientes || 0}</h3>
            <p>Pendientes</p>
          </div>
        </div>
      </div>

      <div className="dashboard-section">
        <h2>Últimas cotizaciones</h2>
        <table className="tabla">
          <thead>
            <tr>
              <th>N° Cotización</th>
              <th>Cliente</th>
              <th>Vendedor</th>
              <th>Estado</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {resumen?.ultimas?.map((c) => (
              <tr key={c.numero_correlativo}>
                <td>{c.numero_correlativo}</td>
                <td>{c.razon_social}</td>
                <td>{c.vendedor}</td>
                <td><span className={`estado estado-${c.estado.toLowerCase()}`}>{c.estado}</span></td>
                <td>S/ {parseFloat(c.total).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}