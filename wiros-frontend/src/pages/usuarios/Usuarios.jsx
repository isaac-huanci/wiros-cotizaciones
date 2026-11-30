import { useEffect, useState } from 'react';
import api from '../../services/api';
import Swal from 'sweetalert2';
import { FiPlus, FiEdit2, FiUserX, FiUserCheck } from 'react-icons/fi';
import {
  validarNombre, validarEmail, validarPassword,
  validarDNI, validarTelefono, soloNumeros, soloLetras
} from '../../utils/validaciones';

export default function Usuarios() {
  const [usuarios, setUsuarios] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editId,   setEditId]   = useState(null);
  const [form, setForm] = useState({
    nombre: '', apellido: '', email: '',
    password: '', telefono: '', dni: '', rol: 'vendedor'
  });
  const [errores, setErrores] = useState({});

  const cargar = () => {
    api.get('/usuarios')
      .then(({ data }) => setUsuarios(data))
      .finally(() => setLoading(false));
  };

  useEffect(() => { cargar(); }, []);

  const validarCampo = (campo, valor) => {
    let error = '';
    switch (campo) {
      case 'nombre':   error = validarNombre(valor, 'El nombre'); break;
      case 'apellido': error = validarNombre(valor, 'El apellido'); break;
      case 'email':    error = validarEmail(valor); break;
      case 'password': error = !editId ? validarPassword(valor) : (valor ? validarPassword(valor) : ''); break;
      case 'dni':      error = valor ? validarDNI(valor) : ''; break;
      case 'telefono': error = validarTelefono(valor); break;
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
      nombre:   validarNombre(form.nombre, 'El nombre'),
      apellido: validarNombre(form.apellido, 'El apellido'),
      email:    validarEmail(form.email),
      password: !editId ? validarPassword(form.password) : '',
      dni:      form.dni ? validarDNI(form.dni) : '',
      telefono: validarTelefono(form.telefono),
    };
    setErrores(nuevosErrores);
    return !Object.values(nuevosErrores).some(e => e !== '');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formularioValido()) return;
    try {
      if (editId) {
        await api.put(`/usuarios/${editId}`, form);
        Swal.fire('Actualizado', 'Usuario actualizado correctamente', 'success');
      } else {
        await api.post('/usuarios', form);
        Swal.fire('Creado', 'Usuario creado correctamente', 'success');
      }
      setShowForm(false);
      setEditId(null);
      setForm({ nombre:'', apellido:'', email:'', password:'', telefono:'', dni:'', rol:'vendedor' });
      setErrores({});
      cargar();
    } catch (err) {
      Swal.fire('Error', err.response?.data?.mensaje || 'Error', 'error');
    }
  };

  const cambiarEstado = async (id, estado) => {
    const result = await Swal.fire({
      title: `¿${estado === 'inactivo' ? 'Desactivar' : 'Activar'} usuario?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, confirmar',
    });
    if (!result.isConfirmed) return;
    try {
      await api.patch(`/usuarios/${id}/estado`, { estado });
      Swal.fire('Listo', `Usuario ${estado} correctamente`, 'success');
      cargar();
    } catch (err) {
      Swal.fire('Error', err.response?.data?.mensaje || 'Error', 'error');
    }
  };

  const handleEdit = (u) => {
    setForm({ nombre: u.nombre, apellido: u.apellido, email: u.email,
              password:'', telefono: u.telefono||'', dni: u.dni||'', rol: u.rol });
    setEditId(u.id);
    setErrores({});
    setShowForm(true);
  };

  if (loading) return <div className="loading">Cargando usuarios...</div>;

  return (
    <div>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:24 }}>
        <div>
          <h1 className="page-title">Usuarios</h1>
          <p className="page-subtitle">Gestión de usuarios del sistema</p>
        </div>
        <button className="btn-primary" onClick={() => {
          setShowForm(true); setEditId(null);
          setForm({ nombre:'', apellido:'', email:'', password:'', telefono:'', dni:'', rol:'vendedor' });
          setErrores({});
        }}>
          <FiPlus /> Nuevo usuario
        </button>
      </div>

      <table className="tabla">
        <thead>
          <tr>
            <th>Nombre</th>
            <th>Email</th>
            <th>Teléfono</th>
            <th>DNI</th>
            <th>Rol</th>
            <th>Estado</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {usuarios.map(u => (
            <tr key={u.id}>
              <td><strong>{u.nombre} {u.apellido}</strong></td>
              <td>{u.email}</td>
              <td>{u.telefono || '—'}</td>
              <td>{u.dni || '—'}</td>
              <td><span className={`badge badge-${u.rol}`}>{u.rol}</span></td>
              <td><span className={`estado estado-${u.estado === 'activo' ? 'aprobada' : 'rechazada'}`}>{u.estado}</span></td>
              <td style={{ display:'flex', gap:6 }}>
                <button className="btn-icon" onClick={() => handleEdit(u)}><FiEdit2 /></button>
                {u.estado === 'activo'
                  ? <button className="btn-icon btn-danger" onClick={() => cambiarEstado(u.id, 'inactivo')}><FiUserX /></button>
                  : <button className="btn-icon btn-success" onClick={() => cambiarEstado(u.id, 'activo')}><FiUserCheck /></button>
                }
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {showForm && (
        <div className="modal-overlay">
          <div className="modal">
            <h2>{editId ? 'Editar usuario' : 'Nuevo usuario'}</h2>
            <form onSubmit={handleSubmit} className="form-grid">

              <div className="form-group">
                <label>Nombre *</label>
                <input
                  value={form.nombre}
                  onChange={e => handleChange('nombre', e.target.value)}
                  onKeyDown={e => soloLetras(e, (msg) => setErrores(prev => ({ ...prev, nombre: msg })))}
                  className={errores.nombre ? 'input-error' : form.nombre ? 'input-success' : ''}
                  placeholder="Ej: Pedro"
                />
                {errores.nombre && <span className="error-msg">{errores.nombre}</span>}
              </div>

              <div className="form-group">
                <label>Apellido *</label>
                <input
                  value={form.apellido}
                  onChange={e => handleChange('apellido', e.target.value)}
                  onKeyDown={e => soloLetras(e, (msg) => setErrores(prev => ({ ...prev, apellido: msg })))}
                  className={errores.apellido ? 'input-error' : form.apellido ? 'input-success' : ''}
                  placeholder="Ej: Castro Contreras"
                />
                {errores.apellido && <span className="error-msg">{errores.apellido}</span>}
              </div>

              <div className="form-group">
                <label>Email *</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={e => handleChange('email', e.target.value)}
                  className={errores.email ? 'input-error' : form.email ? 'input-success' : ''}
                  placeholder="Ej: Cooporacion@wirosservidores.com"
                />
                {errores.email && <span className="error-msg">{errores.email}</span>}
              </div>

              <div className="form-group">
                <label>Contraseña {editId ? '(dejar vacío para no cambiar)' : '*'}</label>
                <input
                  type="password"
                  value={form.password}
                  onChange={e => handleChange('password', e.target.value)}
                  className={errores.password ? 'input-error' : form.password ? 'input-success' : ''}
                  placeholder="Mínimo 6 caracteres"
                />
                {errores.password && <span className="error-msg">{errores.password}</span>}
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
                <label>DNI</label>
                <input
                  value={form.dni}
                  onChange={e => handleChange('dni', e.target.value)}
                  onKeyDown={e => soloNumeros(e, (msg) => setErrores(prev => ({ ...prev, dni: msg })))}
                  maxLength={8}
                  className={errores.dni ? 'input-error' : form.dni && !errores.dni ? 'input-success' : ''}
                  placeholder="8 dígitos — Ej: 12345678"
                />
                {errores.dni && <span className="error-msg">{errores.dni}</span>}
              </div>

              <div className="form-group">
                <label>Rol *</label>


                <select value={form.rol} onChange={e => setForm({...form, rol: e.target.value})}>
                  <option value="vendedor">Vendedor</option>
                  <option value="admin">Administrador</option>
                  <option value="inventario">Encargado de Inventario</option>
                </select>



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