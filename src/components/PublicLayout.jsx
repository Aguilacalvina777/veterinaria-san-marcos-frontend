import React from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

class PageErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="container py-5">
          <div className="alert alert-danger shadow-sm">
            <h5 className="fw-bold mb-1">
              <i className="bi bi-exclamation-triangle-fill me-2"></i>
              Ocurrió un problema al mostrar esta vista
            </h5>
            <p className="mb-0 small">
              Por favor recarga la página o verifica la conexión con el servidor backend.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function PublicLayout() {
  const { notification } = useCart();
  const { status, notice } = useAuth();

  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar />

      {status === 'unavailable' && notice && (
        <div className="bg-warning-subtle border-bottom border-warning py-2 px-3 small text-dark text-center">
          <i className="bi bi-wifi-off me-2"></i>
          <strong>Servidor no disponible:</strong> {notice}
        </div>
      )}

      {/* Cart floating toast / notification banner */}
      {notification && (
        <div
          className="position-fixed bottom-0 end-0 p-3"
          style={{ zIndex: 1080 }}
          role="alert"
          aria-live="assertive"
          aria-atomic="true"
        >
          <div className="toast show align-items-center text-white bg-dark border-0 shadow-lg" role="alert">
            <div className="d-flex">
              <div className="toast-body d-flex align-items-center gap-2">
                <i className="bi bi-info-circle-fill text-warning"></i>
                <span>{notification}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <main className="flex-grow-1">
        <PageErrorBoundary>
          <Outlet />
        </PageErrorBoundary>
      </main>

      <Footer />
    </div>
  );
}
