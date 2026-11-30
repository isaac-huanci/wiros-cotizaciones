import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Swal from 'sweetalert2';
import { FiMail, FiLock, FiEye, FiEyeOff } from 'react-icons/fi';
import './Login.css';

export default function Login() {
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading,  setLoading]  = useState(false);
  const { login } = useAuth();
  const navigate  = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      Swal.fire('Campos requeridos', 'Ingresa email y contraseña', 'warning');
      return;
    }
    setLoading(true);
    try {
      const usuario = await login(email, password);
      Swal.fire({
        icon: 'success',
        title: `Bienvenido, ${usuario.nombre}`,
        showConfirmButton: false,
        timer: 1500,
      });
      navigate('/cotizaciones');
    } catch (err) {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: err.response?.data?.mensaje || 'Credenciales incorrectas',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">

      {/* Panel izquierdo — Logo */}
      <div className="login-left">

        
        <img
          src="/Logo_Wiros.png"
          alt="Wiros Servidores E.I.R.L."
          style={{
            width: '400px',
            height: '400px',
            objectFit: 'contain',
            borderRadius: '50%',
            border: '4px solid #E8531A',
            boxShadow: '0 0 80px rgba(232, 83, 26, 0.4)',
          }}
        />



      </div>
      {/* Panel derecho — Formulario */}
      <div className="login-right">
        <div className="login-card">
          <div className="login-card-header">
            <h3>Iniciar Sesión</h3>
            <p>Ingresa tus credenciales para continuar</p>
          </div>

          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-group">
              <label>Correo electrónico</label>
              <div className="input-wrapper">
                <FiMail className="input-icon" />
                <input
                  type="email"
                  placeholder="correo@wirosservidores.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="form-group">
              <label>Contraseña</label>
              <div className="input-wrapper">
                <FiLock className="input-icon" />
                <input
                  type={showPass ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="toggle-pass"
                  onClick={() => setShowPass(!showPass)}>
                  {showPass ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn-login"
              disabled={loading}>
              {loading ? 'Ingresando...' : 'Ingresar al sistema'}
            </button>
          </form>

          <p className="login-footer">
            Wiros Servidores E.I.R.L. © 2026
          </p>
        </div>
      </div>
    </div>
  );
}