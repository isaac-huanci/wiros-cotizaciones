import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import Swal from 'sweetalert2';
import { FiPlus, FiTrash2, FiArrowLeft } from 'react-icons/fi';

export default function NuevaCotizacion() {
  const [clientes,      setClientes]      = useState([]);
  const [productos,     setProductos]     = useState([]);
  const [clienteId,     setClienteId]     = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [detalle,       setDetalle]       = useState([
    { producto_id: '', descripcion: '', cantidad: 1, precio_unitario: 0, stock_disponible: 0 }
  ]);
  const [erroresDetalle, setErroresDetalle] = useState([{}]);
  const [errorCliente,   setErrorCliente]   = useState('');
  const [loading,        setLoading]        = useState(false);
  const IGV = 0.18;
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/clientes').then(({ data }) => setClientes(data));
    api.get('/productos').then(({ data }) => setProductos(data.filter(p => p.estado === 'activo')));
  }, []);

  const addItem = () => {
    setDetalle([...detalle, { producto_id: '', descripcion: '', cantidad: 1, precio_unitario: 0, stock_disponible: 0 }]);
    setErroresDetalle([...erroresDetalle, {}]);
  };

  const removeItem = (i) => {
    setDetalle(detalle.filter((_, idx) => idx !== i));
    setErroresDetalle(erroresDetalle.filter((_, idx) => idx !== i));
  };

  // Al elegir un producto del catálogo: precio y descripción vienen fijos del inventario
  const seleccionarProducto = (i, producto_id) => {
    const prod = productos.find(p => p.id === parseInt(producto_id));
    const updated = [...detalle];
    updated[i] = {
      ...updated[i],
      producto_id: producto_id ? parseInt(producto_id) : '',
      descripcion: prod ? prod.nombre : '',
      precio_unitario: prod ? parseFloat(prod.precio) : 0,
      stock_disponible: prod ? prod.stock_actual : 0,
    };
    setDetalle(updated);

    const nuevosErrores = [...erroresDetalle];
    nuevosErrores[i] = {
      ...nuevosErrores[i],
      producto_id: !producto_id ? 'Selecciona un producto' : '',
      cantidad: prod && updated[i].cantidad > prod.stock_actual ? 'Cantidad supera el stock disponible' : ''
    };
    setErroresDetalle(nuevosErrores);
  };

  const updateCantidad = (i, value) => {
    const cantidad = parseFloat(value) || 0;
    const updated = [...detalle];
    updated[i] = { ...updated[i], cantidad };
    setDetalle(updated);

    const nuevosErrores = [...erroresDetalle];
    let error = '';
    if (cantidad <= 0) error = 'La cantidad debe ser mayor a 0';
    else if (cantidad > updated[i].stock_disponible) error = `Solo hay ${updated[i].stock_disponible} unidades disponibles`;
    nuevosErrores[i] = { ...nuevosErrores[i], cantidad: error };
    setErroresDetalle(nuevosErrores);
  };

  const subtotal = detalle.reduce((acc, i) => acc + (i.cantidad * i.precio_unitario), 0);
  const igv      = subtotal * IGV;
  const total    = subtotal + igv;

  const formularioValido = () => {
    let valido = true;
    if (!clienteId) { setErrorCliente('Debes seleccionar un cliente'); valido = false; }
    else setErrorCliente('');

    const nuevosErrores = detalle.map(item => {
      const err = {};
      if (!item.producto_id) { err.producto_id = 'Selecciona un producto'; valido = false; }
      if (item.cantidad <= 0) { err.cantidad = 'La cantidad debe ser mayor a 0'; valido = false; }
      else if (item.cantidad > item.stock_disponible) { err.cantidad = `Solo hay ${item.stock_disponible} disponibles`; valido = false; }
      return err;
    });
    setErroresDetalle(nuevosErrores);
    return valido;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formularioValido()) return;
    setLoading(true);
    try {
      const { data } = await api.post('/cotizaciones', {
        cliente_id: parseInt(clienteId),
        observaciones,
        detalle: detalle.map(({ producto_id, descripcion, cantidad, precio_unitario }) =>
          ({ producto_id, descripcion, cantidad, precio_unitario })),
      });
      Swal.fire({
        icon: 'success',
        title: `Cotización ${data.numero_correlativo} creada`,
        text: `Total: S/ ${data.total}`,
        confirmButtonText: 'Ver cotizaciones',
      }).then(() => navigate('/cotizaciones'));
    } catch (err) {
      Swal.fire('Error', err.response?.data?.mensaje || 'Error al crear', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:24 }}>
        <button className="btn-icon" onClick={() => navigate('/cotizaciones')}>
          <FiArrowLeft />
        </button>
        <div>
          <h1 className="page-title">Nueva Cotización</h1>
          <p className="page-subtitle">Completa los datos para generar la cotización</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="card-form">

          <div className="form-group" style={{ marginBottom: 20 }}>
            <label>Cliente *</label>
            <select
              value={clienteId}
              onChange={e => {
                setClienteId(e.target.value);
                setErrorCliente(e.target.value ? '' : 'Debes seleccionar un cliente');
              }}
              className={errorCliente ? 'input-error' : clienteId ? 'input-success' : ''}
            >
              <option value="">Selecciona un cliente...</option>
              {clientes.map(c => (
                <option key={c.id} value={c.id}>{c.razon_social} — {c.ruc}</option>
              ))}
            </select>
            {errorCliente && <span className="error-msg">{errorCliente}</span>}
          </div>

          <div style={{ marginTop: 20 }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
              <h3 style={{ fontSize:15, fontWeight:700, color:'#1A2F5A' }}>Detalle de productos</h3>
              <button type="button" className="btn-secondary" onClick={addItem}>
                <FiPlus /> Agregar ítem
              </button>
            </div>

            <table className="tabla">
              <thead>
                <tr>
                  <th style={{ width:'40%' }}>Producto</th>
                  <th style={{ width:'15%' }}>Cantidad</th>
                  <th style={{ width:'15%' }}>Precio Unit. (S/)</th>
                  <th style={{ width:'15%' }}>Subtotal</th>
                  <th style={{ width:'5%' }}></th>
                </tr>
              </thead>
              <tbody>
                {detalle.map((item, i) => (
                  <tr key={i}>
                    <td>
                      <select
                        className={`input-table ${erroresDetalle[i]?.producto_id ? 'input-error' : item.producto_id ? 'input-success' : ''}`}
                        value={item.producto_id}
                        onChange={e => seleccionarProducto(i, e.target.value)}
                      >
                        <option value="">Selecciona un producto...</option>
                        {productos.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.nombre} — S/ {parseFloat(p.precio).toFixed(2)} (stock: {p.stock_actual})
                          </option>
                        ))}
                      </select>
                      {erroresDetalle[i]?.producto_id &&
                        <span className="error-msg">{erroresDetalle[i].producto_id}</span>}
                    </td>
                    <td>
                      <input
                        className={`input-table ${erroresDetalle[i]?.cantidad ? 'input-error' : ''}`}
                        type="number" min="1" max={item.stock_disponible}
                        value={item.cantidad}
                        onChange={e => updateCantidad(i, e.target.value)}
                      />
                      {erroresDetalle[i]?.cantidad &&
                        <span className="error-msg">{erroresDetalle[i].cantidad}</span>}
                    </td>
                    <td>
                      {/* Precio fijo desde inventario — no editable */}
                      S/ {parseFloat(item.precio_unitario).toFixed(2)}
                    </td>
                    <td>S/ {(item.cantidad * item.precio_unitario).toFixed(2)}</td>
                    <td>
                      {detalle.length > 1 && (
                        <button type="button" className="btn-icon btn-danger" onClick={() => removeItem(i)}>
                          <FiTrash2 />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="totales-box">
            <div className="total-row"><span>Subtotal:</span><span>S/ {subtotal.toFixed(2)}</span></div>
            <div className="total-row"><span>IGV (18%):</span><span>S/ {igv.toFixed(2)}</span></div>
            <div className="total-row total-final"><span>TOTAL:</span><span>S/ {total.toFixed(2)}</span></div>
          </div>

          <div className="form-group" style={{ marginTop:16 }}>
            <label>Observaciones</label>
            <textarea rows={3} value={observaciones} onChange={e => setObservaciones(e.target.value)}
              placeholder="Observaciones adicionales..." />
          </div>

          <div className="form-actions" style={{ marginTop:20 }}>
            <button type="button" className="btn-secondary" onClick={() => navigate('/cotizaciones')}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Generando...' : 'Generar cotización'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}