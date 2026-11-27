/**
 * Capa de comunicación HTTP con la API REST de Spring Boot.
 * Veterinaria San Marcos - EP3 Fullstack II
 * 
 * Gestiona inyección automática del token Bearer, manejo de errores 401/403
 * y parseo seguro de respuestas JSON.
 */

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';

export class ApiError extends Error {
  constructor(status, message, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

/**
 * Función central de fetch con soporte de token Bearer y control de errores.
 */
export async function request(path, { token, onUnauthorized, ...options } = {}) {
  const headers = new Headers(options.headers || {});

  if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch (err) {
    throw new ApiError(0, 'No fue posible conectar con el backend Spring Boot (puerto 8080). Verifica que el servicio esté iniciado.');
  }

  const raw = await response.text();
  let data = null;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = { error: raw };
    }
  }

  if (!response.ok) {
    if (response.status === 401 && typeof onUnauthorized === 'function') {
      onUnauthorized();
    }
    const fallback =
      response.status === 403
        ? 'Sin permisos: tu rol no tiene autorización para esta acción (403).'
        : response.status === 401
        ? 'Sesión no válida o expirada (401).'
        : response.status === 404
        ? 'Recurso no encontrado (404).'
        : `Error HTTP ${response.status}`;
    const msg = data?.error || data?.message || data?.detalle || fallback;
    throw new ApiError(response.status, msg, data);
  }

  return data;
}

// ==========================================
// SERVICIOS ESPECÍFICOS DE LA API REST
// ==========================================

export const authApi = {
  login: (username, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    }),
  getMe: (token) =>
    request('/auth/me', { token }),
  register: (userData) =>
    request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData)
    })
};

export const serviciosApi = {
  getAll: () => request('/api/servicios'),
  getById: (id) => request(`/api/servicios/${id}`),
  create: (data, token) =>
    request('/api/servicios', { method: 'POST', body: JSON.stringify(data), token }),
  update: (id, data, token) =>
    request(`/api/servicios/${id}`, { method: 'PUT', body: JSON.stringify(data), token }),
  delete: (id, token) =>
    request(`/api/servicios/${id}`, { method: 'DELETE', token })
};

export const productosApi = {
  getAll: () => request('/api/productos'),
  getCriticos: (token) => request('/api/productos/criticos', { token }),
  getById: (id) => request(`/api/productos/${id}`),
  create: (data, token) =>
    request('/api/productos', { method: 'POST', body: JSON.stringify(data), token }),
  update: (id, data, token) =>
    request(`/api/productos/${id}`, { method: 'PUT', body: JSON.stringify(data), token }),
  delete: (id, token) =>
    request(`/api/productos/${id}`, { method: 'DELETE', token })
};

export const citasApi = {
  getAll: (token) => request('/api/citas', { token }),
  getMisCitas: (token) => request('/api/citas/mis-citas', { token }),
  create: (data, token) =>
    request('/api/citas', { method: 'POST', body: JSON.stringify(data), token }),
  cambiarEstado: (id, estado, token) =>
    request(`/api/citas/${id}/estado?estado=${encodeURIComponent(estado)}`, { method: 'PUT', token })
};

export const mascotasApi = {
  getAll: (token) => request('/api/mascotas', { token }),
  getMisMascotas: (token) => request('/api/mascotas/mis-mascotas', { token }),
  getById: (id, token) => request(`/api/mascotas/${id}`, { token }),
  create: (data, token) =>
    request('/api/mascotas', { method: 'POST', body: JSON.stringify(data), token })
};

export const fichasApi = {
  getAll: (token) => request('/api/fichas', { token }),
  getByMascota: (mascotaId, token) => request(`/api/fichas/mascota/${mascotaId}`, { token }),
  create: (data, token) =>
    request('/api/fichas', { method: 'POST', body: JSON.stringify(data), token })
};

export const ordenesApi = {
  getAll: (token) => request('/api/ordenes', { token }),
  create: (data, token) =>
    request('/api/ordenes', { method: 'POST', body: JSON.stringify(data), token })
};

export const usuariosApi = {
  getAll: (token) => request('/api/usuarios', { token }),
  cambiarEstado: (id, activo, token) =>
    request(`/api/usuarios/${id}/estado?activo=${activo}`, { method: 'PUT', token })
};
