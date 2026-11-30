import { useEffect, useState } from 'react';
import api from '../../services/api';
import Swal from 'sweetalert2';
import { FiPlus, FiEdit2, FiSearch } from 'react-icons/fi';
import {
  validarNombre, validarEmail, validarRUC,
  validarTelefono, validarRazonSocial,
  soloNumeros
} from '../../utils/validaciones';

export default function Clientes() {
  const [clientes, setClientes] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editId,   setEditId]   = useState(null);
  const [loading,  setLoading]  = useState(true);
  const [form, setForm] = useState({
    razon_social: '', nombre: '', ruc: '', telefono: '', email: ''
  });
  const [errores, setErrores] = useState({});

  const cargar = () => {
    api.get('/clientes')
      .then(({ data }) => setClientes(data))
      .finally(() => setLoading(false));
  };

  useEffect(() => { cargar(); }, []);

  const filtrados = clientes.filter(c =>
    c.razon_social?.toLowerCase().includes(busqueda.toLowerCase()) ||
    c.ruc?.includes(busqueda)
  );

  const validarCampo = (campo, valor) => {
    let error = '';
    switch (campo) {
      case 'razon_social': error = validarRazonSocial(valor); break;
      case 'nombre':       error = validarNombre(valor, 'El nombre'); break;
      case 'ruc':          error = validarRUC(valor); break;
      case 'telefono':     error = validarTelefono(valor); break;
      case 'email':        error = valor ? validarEmail(valor) : ''; break;
      default: break;
    }
    setErrores(prev => ({ ...prev, [campo]: error }));
    return error;
  };

  const handleChange = (campo, valor) => {
    setForm(prev => ({ ...prev, [campo]: valor }));
    validarCampo(campo, valor);
  };

  const formularioValido = () => {
    const nuevosErrores = {
      razon_social: validarRazonSocial(form.razon_social),
      nombre:       validarNombre(form.nombre, 'El nombre'),
      ruc:          validarRUC(form.ruc),
      telefono:     validarTelefono(form.telefono),
      email:        form.email ? validarEmail(form.email) : '',
    };
    setErrores(nuevosErrores);
    return !Object.values(nuevosErrores).some(e => e !== '');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formularioValido()) return;
    try {
      if (editId) {
        await api.put(`/clientes/${editId}`, form);
        Swal.fire('Actualizado', 'Cliente actualizado correctamente', 'success');
      } else {
        await api.post('/clientes', form);
        Swal.fire('Registrado', 'Cliente registrado correctamente', 'success');
      }
      setShowForm(false);
      setEditId(null);
      setForm({ razon_social:'', nombre:'', ruc:'', telefono:'', email:'' });
      setErrores({});
      cargar();
    } catch (err) {
      Swal.fire('Error', err.response?.data?.mensaje || 'Error al guardar', 'error');
    }
  };

  const handleEdit = (c) => {
    setForm({
      razon_social: c.razon_social,
      nombre:       c.nombre,
      ruc:          c.ruc,
      telefono:     c.telefono || '',
      email:        c.email    || ''
    });
    setEditId(c.id);
    setErrores({});
    setShowForm(true);
  };

  if (loading) return <div className="loading">Cargando clientes...</div>;

  return (
    <div>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:24 }}>
        <div>
          <h1 className="page-title">Clientes</h1>
          <p className="page-subtitle">Gestión de clientes de Wiros Servidores</p>
        </div>
        <button className="btn-primary" onClick={() => {
          setShowForm(true); setEditId(null);
          setForm({ razon_social:'', nombre:'', ruc:'', telefono:'', email:'' });
          setErrores({});
        }}>
          <FiPlus /> Nuevo cliente
        </button>
      </div>

      <div className="search-box">
        <FiSearch />
        <input
          placeholder="Buscar por razón social o RUC..."
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
        />
      </div>

      <table className="tabla">
        <thead>
          <tr>
            <th>Razón Social</th>
            <th>Contacto</th>
            <th>RUC</th>
            <th>Teléfono</th>
            <th>Email</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {filtrados.map(c => (
            <tr key={c.id}>
              <td>{c.razon_social}</td>
              <td>{c.nombre}</td>
              <td>{c.ruc}</td>
              <td>{c.telefono || '—'}</td>
              <td>{c.email || '—'}</td>
              <td>
                <button className="btn-icon" onClick={() => handleEdit(c)}>
                  <FiEdit2 />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {showForm && (
        <div className="modal-overlay">
          <div className="modal">
            <h2>{editId ? 'Editar cliente' : 'Nuevo cliente'}</h2>
            <form onSubmit={handleSubmit} className="form-grid">

              <div className="form-group" style={{ gridColumn:'span 2' }}>
                <label>Razón Social *</label>
                <input
                  value={form.razon_social}
                  onChange={e => handleChange('razon_social', e.target.value)}
                  className={errores.razon_social ? 'input-error' : form.razon_social ? 'input-success' : ''}
                  placeholder="Ej: Tech Solutions S.A.C."
                />
                {errores.razon_social && <span className="error-msg">{errores.razon_social}</span>}
              </div>

              <div className="form-group">
                <label>Nombre contacto *</label>
                <input
                  value={form.nombre}
                  onChange={e => handleChange('nombre', e.target.value)}
                  className={errores.nombre ? 'input-error' : form.nombre ? 'input-success' : ''}
                  placeholder="Ej: Ronald Macarena"
                />
                {errores.nombre && <span className="error-msg">{errores.nombre}</span>}
              </div>

              <div className="form-group">
                <label>RUC *</label>
                <input
                  value={form.ruc}
                  onChange={e => handleChange('ruc', e.target.value)}
                  onKeyDown={e => soloNumeros(e, (msg) => setErrores(prev => ({ ...prev, ruc: msg })))}
                  maxLength={11}
                  className={errores.ruc ? 'input-error' : form.ruc && !errores.ruc ? 'input-success' : ''}
                  placeholder="11 dígitos — Ej: 20123456789"
                />
                {errores.ruc && <span className="error-msg">{errores.ruc}</span>}
              </div>

              <div className="form-group">
                <label>Teléfono</label>
                <input
                  value={form.telefono}
                  onChange={e => handleChange('telefono', e.target.value)}
                  onKeyDown={e => soloNumeros(e, (msg) => setErrores(prev => ({ ...prev, telefono: msg })))}
                  maxLength={9}
                  className={errores.telefono ? 'input-error' : form.telefono && !errores.telefono ? 'input-success' : ''}
                  placeholder="9 dígitos — Ej: 987654321"
                />
                {errores.telefono && <span className="error-msg">{errores.telefono}</span>}
              </div>

              <div className="form-group">
                <label>Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={e => handleChange('email', e.target.value)}
                  className={errores.email ? 'input-error' : form.email && !errores.email ? 'input-success' : ''}
                  placeholder="Ej: contacto@empresa.com"
                />
                {errores.email && <span className="error-msg">{errores.email}</span>}
              </div>

              <div className="form-actions">
                <button type="button" className="btn-secondary"
                  onClick={() => { setShowForm(false); setErrores({}); }}>
                  Cancelar
                </button>
                <button type="submit" className="btn-primary">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}