// ============================================================
// CONTEXT DE AUTENTICACIÓN
// Wiros Servidores E.I.R.L.
// ============================================================
import { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [usuario, setUsuario] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const usuarioGuardado = localStorage.getItem('usuario');
    const token           = localStorage.getItem('token');
    if (usuarioGuardado && token) {
      setUsuario(JSON.parse(usuarioGuardado));
      // Refrescar datos del usuario desde el servidor
      api.get('/auth/me')
        .then(({ data }) => {
          setUsuario(data);
          localStorage.setItem('usuario', JSON.stringify(data));
        })
        .catch(() => {
          localStorage.removeItem('token');
          localStorage.removeItem('usuario');
          setUsuario(null);
        });
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('token',   data.token);
    localStorage.setItem('usuario', JSON.stringify(data.usuario));
    setUsuario(data.usuario);
    return data.usuario;
  };

  const logout = async () => {
    try { await api.post('/auth/logout'); } catch {}
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    setUsuario(null);
  };

  const actualizarUsuario = (nuevosDatos) => {
    const actualizado = { ...usuario, ...nuevosDatos };
    setUsuario(actualizado);
    localStorage.setItem('usuario', JSON.stringify(actualizado));
  };

  
 const isAdmin      = () => usuario?.rol === 'admin';
  const isVendedor   = () => usuario?.rol === 'vendedor';
  const isInventario = () => usuario?.rol === 'inventario';

  return (
    <AuthContext.Provider value={{
      usuario, login, logout,
      isAdmin, isVendedor, isInventario,
      actualizarUsuario, loading
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);