import { useEffect, useState } from 'react';
import api from '../../services/api';
import Swal from 'sweetalert2';
import { FiPlus, FiEdit2, FiArrowUp, FiArrowDown } from 'react-icons/fi';
import AlertaStockBajo from '../../components/AlertaStockBajo';

export default function Inventario() {
  const [productos, setProductos] = useState([]);
  const [loading,   setLoading]   = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [editId,   setEditId]   = useState(null);

  const [form, setForm] = useState({
    nombre: '', codigo: '', descripcion: '', precio: '',
    categoria: 'Componentes', stock_inicial: 0, stock_minimo: 0
  });

  const [showMov, setShowMov] = useState(null);
  const [mov, setMov] = useState({ tipo: 'entrada', cantidad: '', motivo: '' });

  const cargar = () => {
    api.get('/productos').then(({ data }) => setProductos(data)).finally(() => setLoading(false));
  };
  useEffect(() => { cargar(); }, []);

  const abrirNuevo = () => {
    setForm({
      nombre: '', codigo: '', descripcion: '', precio: '',
      categoria: 'Componentes', stock_inicial: 0, stock_minimo: 0
    });
    setEditId(null);
    setShowForm(true);
  };

  const abrirEditar = (p) => {
    setForm({
      nombre: p.nombre, codigo: p.codigo || '', descripcion: p.descripcion || '',
      precio: p.precio,
      categoria: p.categoria || 'Componentes', stock_minimo: p.stock_minimo || 0
    });
    setEditId(p.id);
    setShowForm(true);
  };

  const guardar = async (e) => {
    e.preventDefault();
    try {
      if (editId) {
        await api.put(`/productos/${editId}`, form);
        Swal.fire('Actualizado', 'Producto actualizado correctamente', 'success');
      } else {
        await api.post('/productos', form);
        Swal.fire('Creado', 'Producto registrado correctamente', 'success');
      }
      setShowForm(false);
      cargar();
    } catch (err) {
      Swal.fire('Error', err.response?.data?.mensaje || 'Error al guardar', 'error');
    }
  };

  const registrarMovimiento = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/productos/${showMov}/movimiento`, mov);
      Swal.fire('Registrado', 'Movimiento de inventario registrado', 'success');
      setShowMov(null);
      setMov({ tipo: 'entrada', cantidad: '', motivo: '' });
      cargar();
    } catch (err) {
      Swal.fire('Error', err.response?.data?.mensaje || 'Error al registrar movimiento', 'error');
    }
  };

  if (loading) return <div className="loading">Cargando inventario...</div>;

  // ── Agrupar productos por categoría fija ────────────────────
  const grupos = { 'Servidores': [], 'Componentes': [] };
  productos.forEach(p => {
    grupos[p.categoria]?.push(p);
  });
  const nombresGrupos = ['Servidores', 'Componentes'];

  return (
    <div>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:24 }}>
        <div>
          <h1 className="page-title">Inventario</h1>
          <p className="page-subtitle">Gestión de productos y stock — Wiros Servidores</p>
        </div>
        <button className="btn-primary" onClick={abrirNuevo}>
          <FiPlus /> Nuevo producto
        </button>
      </div>

      <AlertaStockBajo productos={productos} />

      {nombresGrupos.map(nombreGrupo => (
        <div key={nombreGrupo} style={{ marginBottom: 28 }}>
          <h3 style={{
            fontSize: 14, fontWeight: 700, color: '#1A2F5A',
            background: '#EEF2F8', padding: '8px 14px', borderRadius: 6, marginBottom: 8
          }}>
            {nombreGrupo} <span style={{ color:'#64748B', fontWeight:400 }}>({grupos[nombreGrupo].length})</span>
          </h3>

          {grupos[nombreGrupo].length === 0 ? (
            <p style={{ color:'#94A3B8', fontSize: 13, padding: '4px 14px' }}>
              Sin productos registrados en esta categoría.
            </p>
          ) : (
            <table className="tabla">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Código</th>
                  <th>Precio</th>
                  <th>Stock actual</th>
                  <th>Stock mínimo</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {grupos[nombreGrupo].map(p => (
                  <tr key={p.id}>
                    <td><strong>{p.nombre}</strong><br /><small>{p.descripcion}</small></td>
                    <td>{p.codigo || '—'}</td>
                    <td>S/ {parseFloat(p.precio).toFixed(2)}</td>
                    <td>
                      <span style={{ color: p.stock_actual <= p.stock_minimo ? '#DC2626' : '#16A34A', fontWeight: 700 }}>
                        {p.stock_actual}
                      </span>
                    </td>
                    <td>{p.stock_minimo}</td>
                    <td>
                      <div style={{ display:'flex', gap:6 }}>
                        <button className="btn-icon" title="Editar" onClick={() => abrirEditar(p)}><FiEdit2 /></button>
                        <button className="btn-icon" title="Registrar entrada/salida" style={{ color:'#2E5BA8' }}
                          onClick={() => setShowMov(p.id)}>
                          <FiArrowUp /><FiArrowDown />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ))}

      {/* Modal: Nuevo/Editar producto */}
      {showForm && (
        <div className="modal-overlay">
          <div className="modal-content card-form">
            <h3>{editId ? 'Editar producto' : 'Nuevo producto'}</h3>
            <form onSubmit={guardar}>
              <div className="form-group">
                <label>Nombre *</label>
                <input value={form.nombre} onChange={e => setForm({...form, nombre: e.target.value})} required />
              </div>
              <div className="form-group">
                <label>Código (SKU)</label>
                <input value={form.codigo} onChange={e => setForm({...form, codigo: e.target.value})}
                  placeholder="Ej: 9810007005004" />
              </div>
              <div className="form-group">
                <label>Descripción</label>
                <input value={form.descripcion} onChange={e => setForm({...form, descripcion: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Precio (S/) *</label>
                <input type="number" step="0.01" min="0" value={form.precio}
                  onChange={e => setForm({...form, precio: e.target.value})} required />
              </div>
              <div className="form-group">
                <label>Categoría *</label>
                <select value={form.categoria} onChange={e => setForm({...form, categoria: e.target.value})} required>
                  <option value="Servidores">Servidores</option>
                  <option value="Componentes">Componentes</option>
                </select>
              </div>
              {!editId && (
                <div className="form-group">
                  <label>Stock inicial</label>
                  <input type="number" min="0" value={form.stock_inicial}
                    onChange={e => setForm({...form, stock_inicial: e.target.value})} />
                </div>
              )}
              <div className="form-group">
                <label>Stock mínimo (alerta)</label>
                <input type="number" min="0" value={form.stock_minimo}
                  onChange={e => setForm({...form, stock_minimo: e.target.value})} />
              </div>
              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancelar</button>
                <button type="submit" className="btn-primary">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Movimiento de stock */}
      {showMov && (
        <div className="modal-overlay">
          <div className="modal-content card-form">
            <h3>Registrar movimiento de stock</h3>
            <form onSubmit={registrarMovimiento}>
              <div className="form-group">
                <label>Tipo *</label>
                <select value={mov.tipo} onChange={e => setMov({...mov, tipo: e.target.value})}>
                  <option value="entrada">Entrada</option>
                  <option value="salida">Salida</option>
                </select>
              </div>
              <div className="form-group">
                <label>Cantidad *</label>
                <input type="number" min="1" value={mov.cantidad}
                  onChange={e => setMov({...mov, cantidad: e.target.value})} required />
              </div>
              <div className="form-group">
                <label>Motivo *</label>
                <input value={mov.motivo} onChange={e => setMov({...mov, motivo: e.target.value})}
                  placeholder="Ej: Compra a proveedor, merma, ajuste..." required />
              </div>
              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowMov(null)}>Cancelar</button>
                <button type="submit" className="btn-primary">Registrar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}