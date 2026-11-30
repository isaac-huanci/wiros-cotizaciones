import { useState, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import Swal from 'sweetalert2';
import {
  validarNombre, validarTelefono, validarDNI,
  soloNumeros, soloLetras
} from '../../utils/validaciones';
import './Perfil.css';

import { FiCamera, FiSave, FiUser, FiTrash2 } from 'react-icons/fi';


export default function Perfil() {
  const { usuario, actualizarUsuario } = useAuth();
  const [form, setForm] = useState({
    nombre:   usuario?.nombre   || '',
    apellido: usuario?.apellido || '',
    telefono: usuario?.telefono || '',
    dni:      usuario?.dni      || '',
  });
  const [errores,  setErrores]  = useState({});
  const [preview,  setPreview]  = useState(
    usuario?.foto_perfil
      ? `http://localhost:3000/uploads/${usuario.foto_perfil}`
      : null
  );
  const [fotoFile, setFotoFile] = useState(null);
  const [loading,  setLoading]  = useState(false);
  const fileRef = useRef();

  const validarCampo = (campo, valor) => {
    let error = '';
    switch (campo) {
      case 'nombre':   error = validarNombre(valor, 'El nombre'); break;
      case 'apellido': error = validarNombre(valor, 'El apellido'); break;
      case 'telefono': error = validarTelefono(valor); break;
      case 'dni':      error = valor ? validarDNI(valor) : ''; break;
      default: break;
    }
    setErrores(prev => ({ ...prev, [campo]: error }));
    return error;
  };

  const handleChange = (campo, valor) => {
    setForm(prev => ({ ...prev, [campo]: valor }));
    validarCampo(campo, valor);
  };

  const handleFoto = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    if (!['jpg','jpeg','png'].includes(ext)) {
      Swal.fire('Error', 'Solo se permiten imágenes JPG o PNG', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      Swal.fire('Error', 'La imagen no debe superar 2MB', 'error');
      return;
    }
    setFotoFile(file);
    setPreview(URL.createObjectURL(file));
  };

  const formularioValido = () => {
    const nuevosErrores = {
      nombre:   validarNombre(form.nombre, 'El nombre'),
      apellido: validarNombre(form.apellido, 'El apellido'),
      telefono: validarTelefono(form.telefono),
      dni:      form.dni ? validarDNI(form.dni) : '',
    };
    setErrores(nuevosErrores);
    return !Object.values(nuevosErrores).some(e => e !== '');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formularioValido()) return;
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('nombre',   form.nombre);
      formData.append('apellido', form.apellido);
      formData.append('telefono', form.telefono);
      formData.append('dni',      form.dni);
      formData.append('email',    usuario.email);
      formData.append('rol',      usuario.rol);
      if (fotoFile) formData.append('foto_perfil', fotoFile);

      await api.put(`/usuarios/${usuario.id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const { data: usuarioActualizado } = await api.get('/auth/me');
      actualizarUsuario(usuarioActualizado);

      if (usuarioActualizado.foto_perfil) {
        setPreview(`http://localhost:3000/uploads/${usuarioActualizado.foto_perfil}`);
      }

      Swal.fire({
        icon: 'success',
        title: 'Perfil actualizado',
        showConfirmButton: false,
        timer: 1500,
      });
    } catch (err) {
      Swal.fire('Error', err.response?.data?.mensaje || 'Error al actualizar', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 className="page-title">Mi Perfil</h1>
        <p className="page-subtitle">Actualiza tu información personal</p>
      </div>

      <div className="perfil-grid">
        <div className="card-form perfil-foto-card">






          <div className="foto-container">
          {preview ? (
            <img src={preview} alt="Foto de perfil" className="foto-perfil-img" />
          ) : (
            <div className="foto-placeholder">
              <FiUser size={48} color="#94A3B8" />
            </div>
          )}
          <button className="foto-btn" onClick={() => fileRef.current.click()} type="button">
            <FiCamera size={16} />
          </button>
          {preview && (
            <button className="foto-delete-btn" type="button"
              onClick={async () => {
                const result = await Swal.fire({
                  title: '¿Eliminar foto?',
                  icon: 'warning',
                  showCancelButton: true,
                  confirmButtonText: 'Sí, eliminar',
                  cancelButtonText: 'Cancelar',
                });
                if (!result.isConfirmed) return;
                try {
                  const formData = new FormData();
                  formData.append('nombre',      usuario.nombre);
                  formData.append('apellido',    usuario.apellido);
                  formData.append('telefono',    usuario.telefono || '');
                  formData.append('dni',         usuario.dni || '');
                  formData.append('email',       usuario.email);
                  formData.append('rol',         usuario.rol);
                  formData.append('foto_perfil', '');
                  await api.put(`/usuarios/${usuario.id}`, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                  });
                  setPreview(null);
                  setFotoFile(null);
                  actualizarUsuario({ ...usuario, foto_perfil: null });
                  Swal.fire({
                    icon: 'success',
                    title: 'Foto eliminada',
                    showConfirmButton: false,
                    timer: 1500,
                  });
                } catch (err) {
                  Swal.fire('Error', 'No se pudo eliminar la foto', 'error');
                }
              }}>
              <FiTrash2 size={14} />
            </button>
          )}


            




            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png"
              style={{ display: 'none' }}
              onChange={handleFoto}
            />
          </div>

          <h3 className="perfil-nombre">{usuario?.nombre} {usuario?.apellido}</h3>
          <span className={`badge badge-${usuario?.rol}`}>
            {usuario?.rol === 'admin' ? 'Administrador' : 'Vendedor'}
          </span>
          <p className="perfil-email">{usuario?.email}</p>

          <div className="perfil-info-box">
            <div className="perfil-info-row">
              <span>DNI</span>
              <span>{usuario?.dni || '—'}</span>
            </div>
            <div className="perfil-info-row">
              <span>Teléfono</span>
              <span>{usuario?.telefono || '—'}</span>
            </div>
            <div className="perfil-info-row">
              <span>Rol</span>
              <span>{usuario?.rol === 'admin' ? 'Administrador' : 'Vendedor'}</span>
            </div>
          </div>
        </div>

        <div className="card-form">
          <h2 style={{ fontSize:16, fontWeight:700, color:'#1A2F5A', marginBottom:20 }}>
            Editar información
          </h2>

          <form onSubmit={handleSubmit} className="form-grid">

            <div className="form-group">
              <label>Nombre *</label>
              <input
                value={form.nombre}
                onChange={e => handleChange('nombre', e.target.value)}
                onKeyDown={e => soloLetras(e, (msg) => setErrores(prev => ({ ...prev, nombre: msg })))}
                className={errores.nombre ? 'input-error' : form.nombre ? 'input-success' : ''}
                placeholder="Ej: Isaac"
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
                placeholder="Ej: Huanci Chujai"
              />
              {errores.apellido && <span className="error-msg">{errores.apellido}</span>}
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

            <div className="form-group" style={{ gridColumn:'span 2' }}>
              <label>Correo electrónico</label>
              <input
                value={usuario?.email}
                disabled
                style={{ background:'#F0F4F8', color:'#94A3B8', cursor:'not-allowed' }}
              />
              <span style={{ fontSize:11, color:'#94A3B8', marginTop:4 }}>
                El correo no puede modificarse
              </span>
            </div>

            <div className="form-group" style={{ gridColumn:'span 2' }}>
              <label>Foto de perfil</label>
              <div className="foto-upload-area" onClick={() => fileRef.current.click()}>
                {preview ? (
                  <img src={preview} alt="preview"
                    style={{ width:60, height:60, borderRadius:'50%', objectFit:'cover' }} />
                ) : (
                  <FiCamera size={24} color="#94A3B8" />
                )}
                <span>{fotoFile ? fotoFile.name : 'Haz clic para subir una foto (JPG o PNG, máx. 2MB)'}</span>
              </div>
            </div>

            <div className="form-actions" style={{ marginTop:20 }}>
              <button type="submit" className="btn-primary" disabled={loading}>
                <FiSave />
                {loading ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}