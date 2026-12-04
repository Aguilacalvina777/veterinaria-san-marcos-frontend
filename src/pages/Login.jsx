import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login, notice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password.trim()) {
      setError('Por favor ingresa tu correo y contraseña.');
      return;
    }

    setLoading(true);
    try {
      const res = await login(email, password);
      setLoading(false);
      if (res.success) {
        if (
          res.user.role === 'Administrador' ||
          res.user.role === 'Recepcionista' ||
          res.user.roleCode === 'ADMIN' ||
          res.user.roleCode === 'RECEPCIONISTA'
        ) {
          navigate('/admin');
        } else {
          navigate(from === '/login' ? '/' : from);
        }
      } else {
        setError(res.message);
      }
    } catch (err) {
      setLoading(false);
      setError(err.message || 'Error al iniciar sesión.');
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-7 col-lg-5">
          <div className="card border-0 shadow-sm p-4 p-md-5 bg-white">
            <div className="text-center mb-4">
              <span className="fs-1">🐾</span>
              <h2 className="fw-bold text-dark mt-2">Iniciar Sesión</h2>
              <p className="text-muted small">
                Accede a tu cuenta de Veterinaria San Marcos
              </p>
            </div>

            {notice && !error && (
              <div className="alert alert-warning py-2 px-3 small d-flex align-items-center mb-3">
                <i className="bi bi-info-circle-fill me-2 fs-5"></i>
                <span>{notice}</span>
              </div>
            )}

            {error && (
              <div className="alert alert-danger py-2 px-3 small d-flex align-items-center mb-3" data-testid="login-error">
                <i className="bi bi-exclamation-octagon-fill me-2 fs-5"></i>
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="mb-3">
                <label className="form-label small fw-semibold">Usuario o Correo Electrónico</label>
                <div className="input-group">
                  <span className="input-group-text bg-light border-end-0">
                    <i className="bi bi-envelope text-muted"></i>
                  </span>
                  <input
                    type="text"
                    className="form-control border-start-0"
                    placeholder="usuario o ejemplo@correo.cl"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    data-testid="email-input"
                  />
                </div>
              </div>

              <div className="mb-4">
                <label className="form-label small fw-semibold">Contraseña</label>
                <div className="input-group">
                  <span className="input-group-text bg-light border-end-0">
                    <i className="bi bi-lock text-muted"></i>
                  </span>
                  <input
                    type="password"
                    className="form-control border-start-0"
                    placeholder="••••••••"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    data-testid="password-input"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn btn-primary w-100 py-2 fw-bold"
                data-testid="btn-login-submit"
              >
                {loading ? 'Comprobando credenciales...' : 'Entrar al Sistema'}
              </button>
            </form>

            <div className="mt-4 text-center small text-muted">
              ¿No tienes cuenta?{' '}
              <Link to="/registro" className="fw-semibold text-teal" style={{ color: '#0d9488' }}>
                Regístrate aquí
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
