import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout          from './components/layout/Layout';
import Login           from './pages/auth/Login';
import Dashboard       from './pages/dashboard/Dashboard';
import Clientes        from './pages/clientes/Clientes';
import Cotizaciones    from './pages/cotizaciones/Cotizaciones';
import NuevaCotizacion from './pages/cotizaciones/NuevaCotizacion';
import Usuarios        from './pages/usuarios/Usuarios';
import Reportes        from './pages/reportes/Reportes';
import Inventario      from './pages/inventario/Inventario';
import Perfil          from './pages/perfil/Perfil';

// Página de inicio según el rol
const homeByRole = (rol) => {
  if (rol === 'admin')      return '/dashboard';
  if (rol === 'inventario') return '/inventario';
  return '/cotizaciones';
};

const PrivateRoute = ({ children }) => {
  const { usuario, loading } = useAuth();
  if (loading) return <div className="loading">Cargando...</div>;
  return usuario ? children : <Navigate to="/login" />;
};

// Ruta restringida a ciertos roles
const RoleRoute = ({ roles, children }) => {
  const { usuario, loading } = useAuth();
  if (loading) return <div className="loading">Cargando...</div>;
  if (!usuario) return <Navigate to="/login" />;
  if (!roles.includes(usuario.rol)) return <Navigate to={homeByRole(usuario.rol)} />;
  return children;
};

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={
        <PrivateRoute>
          <Layout />
        </PrivateRoute>
      }>
        <Route index element={<HomeRedirect />} />
        <Route path="dashboard" element={<RoleRoute roles={['admin']}><Dashboard /></RoleRoute>} />
        <Route path="cotizaciones"       element={<RoleRoute roles={['admin','vendedor']}><Cotizaciones /></RoleRoute>} />
        <Route path="cotizaciones/nueva" element={<RoleRoute roles={['admin','vendedor']}><NuevaCotizacion /></RoleRoute>} />
        <Route path="clientes"           element={<RoleRoute roles={['admin','vendedor']}><Clientes /></RoleRoute>} />
        <Route path="inventario"         element={<RoleRoute roles={['admin','inventario']}><Inventario /></RoleRoute>} />
        <Route path="usuarios"           element={<RoleRoute roles={['admin']}><Usuarios /></RoleRoute>} />
        <Route path="reportes"           element={<RoleRoute roles={['admin']}><Reportes /></RoleRoute>} />
        <Route path="perfil" element={<Perfil />} />
      </Route>
      <Route path="*" element={<Navigate to="/login" />} />
    </Routes>
  );
}

function HomeRedirect() {
  const { usuario, loading } = useAuth();
  if (loading) return <div className="loading">Cargando...</div>;
  return <Navigate to={homeByRole(usuario?.rol)} />;
}