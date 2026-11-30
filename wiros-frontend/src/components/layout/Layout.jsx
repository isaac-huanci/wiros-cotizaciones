// ============================================================
// LAYOUT PRINCIPAL — SIDEBAR + CONTENIDO
// Wiros Servidores E.I.R.L.
// ============================================================
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';


import {
  FiHome, FiFileText, FiUsers, FiUserCheck,
  FiLogOut, FiSettings, FiUser, FiBox
} from 'react-icons/fi';
import './Layout.css';

export default function Layout() {
  const { usuario, logout, isAdmin, isInventario } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="layout">

      {/* ── SIDEBAR ─────────────────────────────────────── */}
      <aside className="sidebar">



        <div className="sidebar-logo" style={{ display:'flex', justifyContent:'center', padding:'16px' }}>
          <img
            src="/Logo_Wiros.png"
            alt="Wiros Servidores"
            style={{
              width: '120px',
              height: '120px',
              objectFit: 'contain',
              objectPosition: 'center',
              borderRadius: '50%',
              border: '2px solid #E8531A',
            }}
          />
        </div>




        {/* Usuario */}
        <div className="sidebar-user">
          <div className="sidebar-user-avatar">
            {usuario?.nombre?.charAt(0)}{usuario?.apellido?.charAt(0)}
          </div>
          <div className="sidebar-user-info">
            <p className="sidebar-user-name">
              {usuario?.nombre} {usuario?.apellido}
            </p>


            <span className={`badge badge-${usuario?.rol}`}>
              {usuario?.rol === 'admin' ? 'Admin' : usuario?.rol === 'inventario' ? 'Inventario' : 'Vendedor'}
            </span>



          </div>
        </div>




        {/* Navegación */}
        <nav className="sidebar-nav">

          {isAdmin() && (
            <NavLink to="/dashboard" className={({ isActive }) =>
              isActive ? 'nav-item active' : 'nav-item'}>
              <FiHome /> Dashboard
            </NavLink>
          )}

          {!isInventario() && (
            <>
              <NavLink to="/cotizaciones" className={({ isActive }) =>
                isActive ? 'nav-item active' : 'nav-item'}>
                <FiFileText /> Cotizaciones
              </NavLink>

              <NavLink to="/clientes" className={({ isActive }) =>
                isActive ? 'nav-item active' : 'nav-item'}>
                <FiUsers /> Clientes
              </NavLink>
            </>
          )}

          {(isAdmin() || isInventario()) && (
            <NavLink to="/inventario" className={({ isActive }) =>
              isActive ? 'nav-item active' : 'nav-item'}>
              <FiBox /> Inventario
            </NavLink>
          )}

          <NavLink to="/perfil" className={({ isActive }) =>
            isActive ? 'nav-item active' : 'nav-item'}>
            <FiUser /> Mi Perfil
          </NavLink>

          {isAdmin() && (
            <>
              <NavLink to="/usuarios" className={({ isActive }) =>
                isActive ? 'nav-item active' : 'nav-item'}>
                <FiUserCheck /> Usuarios
              </NavLink>
              <NavLink to="/reportes" className={({ isActive }) =>
                isActive ? 'nav-item active' : 'nav-item'}>
                <FiFileText /> Reportes
              </NavLink>
            </>
          )}

        </nav>







        {/* Logout */}
        <button className="sidebar-logout" onClick={handleLogout}>
          <FiLogOut /> Cerrar sesión
        </button>

      </aside>

      {/* ── CONTENIDO ───────────────────────────────────── */}
      <main className="main-content">
        <Outlet />
      </main>

    </div>
  );
}