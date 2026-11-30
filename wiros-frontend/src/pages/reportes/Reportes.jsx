// ============================================================
// PÁGINA DE REPORTES
// Solo ADMINISTRADOR
// ============================================================
import { useEffect, useState } from 'react';
import api from '../../services/api';
import Swal from 'sweetalert2';
import { FiDownload, FiSearch } from 'react-icons/fi';

export default function Reportes() {
  const [cotizaciones, setCotizaciones] = useState([]);
  const [loading,      setLoading]      = useState(false);
  const [filtros, setFiltros] = useState({
    fecha_inicio: '',
    fecha_fin:    '',
    estado:       '',
  });

  const cargar = async () => {
    setLoading(true);
    try {


      const params = new URLSearchParams();
      if (filtros.fecha_inicio) params.append('fecha_inicio', filtros.fecha_inicio);
      if (filtros.fecha_fin)    params.append('fecha_fin',    filtros.fecha_fin);
      if (filtros.estado)       params.append('estado',       filtros.estado);
      console.log('Filtros enviados:', params.toString());

      const { data } = await api.get(`/reportes?${params.toString()}`);
      setCotizaciones(data.cotizaciones);
    } catch (err) {
      Swal.fire('Error', 'No se pudo cargar el reporte', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { cargar(); }, []);

  const exportarPDF = async () => {
    const token = localStorage.getItem('token');
    const params = new URLSearchParams();
    if (filtros.fecha_inicio) params.append('fecha_inicio', filtros.fecha_inicio);
    if (filtros.fecha_fin)    params.append('fecha_fin',    filtros.fecha_fin);
    if (filtros.estado)       params.append('estado',       filtros.estado);
    window.open(
      `http://localhost:3000/api/reportes/pdf?${params.toString()}&token=${token}`,
      '_blank'
    );
  };

  const totalGeneral = cotizaciones.reduce((acc, c) => acc + parseFloat(c.total), 0);

  return (
    <div>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:24 }}>
        <div>
          <h1 className="page-title">Reportes</h1>
          <p className="page-subtitle">Reporte de cotizaciones — Wiros Servidores E.I.R.L.</p>
        </div>
        <button className="btn-primary" onClick={exportarPDF}>
          <FiDownload /> Exportar PDF
        </button>
      </div>

      {/* Filtros */}
      <div className="card-form" style={{ marginBottom: 20 }}>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr auto', gap:16, alignItems:'end' }}>
          <div className="form-group">
            <label>Fecha inicio</label>
            <input type="date"
              value={filtros.fecha_inicio}
              onChange={e => setFiltros({...filtros, fecha_inicio: e.target.value})} />
          </div>
          <div className="form-group">
            <label>Fecha fin</label>
            <input type="date"
              value={filtros.fecha_fin}
              onChange={e => setFiltros({...filtros, fecha_fin: e.target.value})} />
          </div>
          <div className="form-group">
            <label>Estado</label>
            <select value={filtros.estado}
              onChange={e => setFiltros({...filtros, estado: e.target.value})}>
              <option value="">Todos</option>
              <option value="Pendiente">Pendiente</option>
              <option value="Enviada">Enviada</option>
              <option value="Aprobada">Aprobada</option>
              <option value="Rechazada">Rechazada</option>
            </select>
          </div>
          <button className="btn-primary" onClick={cargar} disabled={loading}>
            <FiSearch /> {loading ? 'Buscando...' : 'Buscar'}
          </button>
        </div>
      </div>

      {/* Resumen */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:16, marginBottom:20 }}>
        {[
          { label:'Total cotizaciones', value: cotizaciones.length, color:'#2E5BA8' },
          { label:'Aprobadas',  value: cotizaciones.filter(c=>c.estado==='Aprobada').length,  color:'#16A34A' },
          { label:'Rechazadas', value: cotizaciones.filter(c=>c.estado==='Rechazada').length, color:'#DC2626' },
          { label:'Monto total', value: `S/ ${totalGeneral.toFixed(2)}`, color:'#E8531A' },
        ].map(({ label, value, color }) => (
          <div key={label} className="card-form" style={{ borderLeft:`4px solid ${color}` }}>
            <p style={{ fontSize:12, color:'#64748B', marginBottom:4 }}>{label}</p>
            <p style={{ fontSize:22, fontWeight:700, color }}>{value}</p>
          </div>
        ))}
      </div>

      {/* Tabla */}
      <table className="tabla">
        <thead>
          <tr>
            <th>N° Cotización</th>
            <th>Fecha</th>
            <th>Cliente</th>
            <th>RUC</th>
            <th>Vendedor</th>
            <th>Estado</th>
            <th>Subtotal</th>
            <th>IGV</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {cotizaciones.length === 0 ? (
            <tr>
              <td colSpan={9} style={{ textAlign:'center', color:'#64748B', padding:32 }}>
                No se encontraron cotizaciones
              </td>
            </tr>
          ) : cotizaciones.map(c => (
            <tr key={c.numero_correlativo}>
              <td><strong>{c.numero_correlativo}</strong></td>
              <td>{new Date(c.fecha).toLocaleDateString('es-PE')}</td>
              <td>{c.razon_social}</td>
              <td>{c.ruc}</td>
              <td>{c.vendedor_nombre} {c.vendedor_apellido}</td>
              <td><span className={`estado estado-${c.estado.toLowerCase()}`}>{c.estado}</span></td>
              <td>S/ {parseFloat(c.subtotal).toFixed(2)}</td>
              <td>S/ {parseFloat(c.igv).toFixed(2)}</td>
              <td><strong>S/ {parseFloat(c.total).toFixed(2)}</strong></td>
            </tr>
          ))}
        </tbody>
        {cotizaciones.length > 0 && (
          <tfoot>
            <tr style={{ background:'#1A2F5A', color:'white' }}>
              <td colSpan={8} style={{ padding:'12px 16px', fontWeight:700, fontSize:14 }}>
                TOTAL GENERAL
              </td>
              <td style={{ padding:'12px 16px', fontWeight:700, fontSize:14 }}>
                S/ {totalGeneral.toFixed(2)}
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}