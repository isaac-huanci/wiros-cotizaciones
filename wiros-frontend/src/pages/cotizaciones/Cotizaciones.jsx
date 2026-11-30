import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import Swal from 'sweetalert2';
import { FiPlus, FiFileText, FiSend, FiDownload } from 'react-icons/fi';

export default function Cotizaciones() {
  const [cotizaciones, setCotizaciones] = useState([]);
  const [loading,      setLoading]      = useState(true);
  const navigate = useNavigate();

  const cargar = () => {
    api.get('/cotizaciones')
      .then(({ data }) => setCotizaciones(data))
      .finally(() => setLoading(false));
  };

  useEffect(() => { cargar(); }, []);

  const verPDF = (id) => {
    const token = localStorage.getItem('token');
    window.open(`http://localhost:3000/api/cotizaciones/${id}/pdf?token=${token}`, '_blank');
  };

  const verComprobante = async (cotizacionId) => {
    try {
      // Buscamos el comprobante asociado a esta cotización
      const { data } = await api.get('/comprobantes');
      const comp = data.find(c => c.cotizacion_id === cotizacionId);
      if (!comp) {
        Swal.fire('No encontrado', 'No se encontró el comprobante para esta cotización', 'warning');
        return;
      }
      const token = localStorage.getItem('token');
      window.open(`http://localhost:3000/api/comprobantes/${comp.id}/pdf?token=${token}`, '_blank');
    } catch (err) {
      Swal.fire('Error', 'No se pudo obtener el comprobante', 'error');
    }
  };

  const cambiarEstado = async (id, estado) => {
    try {
      const { data } = await api.patch(`/cotizaciones/${id}/estado`, { estado });
      if (estado === 'Aprobada') {
        Swal.fire({
          icon: 'success',
          title: 'Cotización aprobada',
          text: 'Se descontó el stock y se generó el comprobante de venta correspondiente.',
        });
      } else {
        Swal.fire('Actualizado', `Estado cambiado a: ${estado}`, 'success');
      }
      cargar();
    } catch (err) {
      Swal.fire('Error', err.response?.data?.mensaje || 'Error', 'error');
    }
  };

  const enviarCotizacion = async (id, clienteEmail, numeroCorrelativo) => {
    if (!clienteEmail) {
      Swal.fire('Sin email', 'Este cliente no tiene email registrado. Actualiza los datos del cliente primero.', 'warning');
      return;
    }
    const result = await Swal.fire({
      title: '📧 Enviar cotización',
      html: `Se enviará la cotización <strong>${numeroCorrelativo}</strong> al correo:<br><br><strong>${clienteEmail}</strong>`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, enviar',
      cancelButtonText: 'Cancelar',
    });
    if (!result.isConfirmed) return;
    try {
      await api.post(`/cotizaciones/${id}/enviar`, { canal: 'email', destinatario: clienteEmail });
      Swal.fire({ icon: 'success', title: '¡Cotización enviada!', text: `Cotización enviada correctamente a ${clienteEmail}`, showConfirmButton: false, timer: 2500 });
      cargar();
    } catch (err) {
      Swal.fire('Error', err.response?.data?.mensaje || 'Error al enviar', 'error');
    }
  };

  if (loading) return <div className="loading">Cargando cotizaciones...</div>;

  return (
    <div>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:24 }}>
        <div>
          <h1 className="page-title">Cotizaciones</h1>
          <p className="page-subtitle">Gestión de cotizaciones — Wiros Servidores</p>
        </div>
        <button className="btn-primary" onClick={() => navigate('/cotizaciones/nueva')}>
          <FiPlus /> Nueva cotización
        </button>
      </div>

      <table className="tabla">
        <thead>
          <tr>
            <th>N° Cotización</th>
            <th>Cliente</th>
            <th>Vendedor</th>
            <th>Fecha</th>
            <th>Estado</th>
            <th>Total</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {cotizaciones.map(c => (
            <tr key={c.id}>
              <td><strong>{c.numero_correlativo}</strong></td>
              <td>{c.razon_social}</td>
              <td>{c.vendedor_nombre} {c.vendedor_apellido}</td>
              <td>{new Date(c.fecha).toLocaleDateString('es-PE')}</td>
              <td><span className={`estado estado-${c.estado.toLowerCase()}`}>{c.estado}</span></td>
              <td>S/ {parseFloat(c.total).toFixed(2)}</td>
              <td>
                <div style={{ display:'flex', gap:6, alignItems:'center' }}>
                  <button className="btn-icon" title="Ver PDF cotización" onClick={() => verPDF(c.id)}>
                    <FiFileText />
                  </button>

                  {c.estado === 'Aprobada' && (
                    <button className="btn-icon" title="Descargar comprobante de venta"
                      style={{ color:'#16A34A', borderColor:'#16A34A' }}
                      onClick={() => verComprobante(c.id)}>
                      <FiDownload />
                    </button>
                  )}

                  <button className="btn-icon" title="Enviar por Email"
                    onClick={() => enviarCotizacion(c.id, c.cliente_email, c.numero_correlativo)}
                    style={{ color:'#16A34A', borderColor:'#16A34A' }}>
                    <FiSend />
                  </button>

                  {c.estado !== 'Aprobada' && c.estado !== 'Rechazada' && c.estado !== 'Reemplazada' && (
                    <select className="select-estado" value={c.estado} onChange={e => cambiarEstado(c.id, e.target.value)}>
                      <option value="Pendiente">Pendiente</option>
                      <option value="Enviada">Enviada</option>
                      <option value="Aprobada">Aprobada</option>
                      <option value="Rechazada">Rechazada</option>
                    </select>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}