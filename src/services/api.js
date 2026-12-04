/**
 * Capa de comunicación HTTP con la API REST de Spring Boot.
 * Veterinaria San Marcos - Integración Real Frontend <-> Backend
 *
 * Gestiona inyección automática del token Bearer, manejo de errores 401/403,
 * errores de red y adaptación de contratos del backend hacia los componentes React.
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
  } catch {
    throw new ApiError(
      0,
      'No fue posible conectar con el servidor. Verifica que el servicio esté iniciado.'
    );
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
        ? 'Sesión no válida o expirada (401). Inicia sesión nuevamente.'
        : response.status === 404
        ? 'Recurso no encontrado (404).'
        : `Error HTTP ${response.status}`;
    const msg = data?.error || data?.message || data?.detalle || fallback;
    throw new ApiError(response.status, msg, data);
  }

  return data;
}

// ==========================================
// ADAPTADORES DE CONTRATOS BACKEND -> FRONTEND
// ==========================================

export function mapProducto(p) {
  if (!p) return null;
  return {
    id: p.id,
    code: p.codigo,
    codigo: p.codigo,
    category: p.categoria,
    categoria: p.categoria,
    name: p.nombre,
    nombre: p.nombre,
    activeIngredient: p.principioActivo || '',
    principioActivo: p.principioActivo || '',
    presentation: p.presentacion || '',
    presentacion: p.presentacion || '',
    species: p.especie || 'Todas',
    especie: p.especie || 'Todas',
    stock: Number(p.stock ?? 0),
    criticalStock: Number(p.criticalStock ?? 15),
    price: Number(p.precio ?? 0),
    precio: Number(p.precio ?? 0),
    offerPrice: p.offerPrice != null ? Number(p.offerPrice) : null,
    image:
      p.image ||
      'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=500&auto=format&fit=crop&q=60',
    description: p.description || ''
  };
}

export function toBackendProducto(p) {
  return {
    codigo: p.code || p.codigo,
    categoria: p.category || p.categoria,
    nombre: p.name || p.nombre,
    principioActivo: p.activeIngredient || p.principioActivo || '',
    presentacion: p.presentation || p.presentacion || '',
    especie: p.species || p.especie || 'Perro / Gato',
    stock: Number(p.stock ?? 0),
    criticalStock: Number(p.criticalStock ?? 15),
    precio: Number(p.price ?? p.precio ?? 0),
    offerPrice: p.offerPrice ? Number(p.offerPrice) : null,
    image: p.image || '',
    description: p.description || ''
  };
}

export function mapServicio(s) {
  if (!s) return null;
  return {
    id: s.id,
    code: s.codigo,
    codigo: s.codigo,
    category: s.categoria,
    categoria: s.categoria,
    name: s.nombre,
    nombre: s.nombre,
    species: s.especie || 'Todas',
    especie: s.especie || 'Todas',
    duration: s.duracion || '30 min',
    duracion: s.duracion || '30 min',
    price: Number(s.precio ?? 0),
    precio: Number(s.precio ?? 0),
    observations: s.observaciones || ''
  };
}

const CITA_ESTADO_MAP = {
  PENDIENTE: 'Pendiente',
  CONFIRMADA: 'Confirmada',
  REAGENDADA: 'Reagendada',
  COMPLETADA: 'Completada',
  CANCELADA: 'Cancelada'
};

export function mapCita(c) {
  if (!c) return null;
  const estadoUpper = String(c.estado || 'PENDIENTE').toUpperCase();
  return {
    id: c.id,
    date: c.fecha,
    fecha: c.fecha,
    time: c.hora,
    hora: c.hora,
    petName: c.mascotaNombre,
    mascotaNombre: c.mascotaNombre,
    species: c.mascotaEspecie || 'Perro',
    serviceCode: c.servicioCodigo || '',
    serviceName: c.servicioNombre,
    ownerName: c.tutorNombre,
    phone: c.tutorTelefono || '',
    email: c.tutorEmail || '',
    status: CITA_ESTADO_MAP[estadoUpper] || c.estado || 'Pendiente',
    estado: estadoUpper,
    notes: c.notas || '',
    createdAt: c.fechaCreacion || ''
  };
}

export function mapMascota(m) {
  if (!m) return null;
  return {
    id: m.id,
    name: m.nombre,
    nombre: m.nombre,
    species: m.especie,
    especie: m.especie,
    breed: m.raza || 'Mestizo',
    raza: m.raza || 'Mestizo',
    age: m.edad != null ? `${m.edad} años` : 'N/A',
    edad: m.edad,
    gender: m.sexo || 'No especificado',
    sexo: m.sexo || 'No especificado',
    weight: m.peso || 'N/A',
    peso: m.peso || '',
    chipNumber: m.chipNumero || '',
    ownerName: m.cliente?.nombre || '',
    ownerEmail: m.cliente?.email || '',
    clienteId: m.cliente?.id || null,
    vaccines: [],
    history: []
  };
}

export function mapOrden(o) {
  if (!o) return null;
  return {
    id: o.codigoOrden || String(o.id),
    dbId: o.id,
    codigoOrden: o.codigoOrden,
    createdAt: o.fechaCreacion,
    customer: {
      firstName: (o.clienteNombre || '').split(' ')[0] || o.clienteNombre || '',
      lastName: (o.clienteNombre || '').split(' ').slice(1).join(' ') || '',
      fullName: o.clienteNombre || '',
      email: o.clienteEmail || '',
      street: o.direccion || '',
      comuna: o.comuna || '',
      notes: o.notas || ''
    },
    items: (o.items || []).map(i => ({
      code: i.codigo,
      name: i.nombre,
      price: Number(i.precio ?? 0),
      quantity: Number(i.cantidad ?? 1),
      subtotal: Number(i.subtotal ?? 0)
    })),
    total: Number(o.total ?? 0),
    paymentMethod: o.metodoPago || 'Webpay Plus',
    status: o.estado || 'Aprobado'
  };
}

const ROL_LABELS = {
  ADMIN: 'Administrador',
  RECEPCIONISTA: 'Recepcionista',
  CLIENTE: 'Dueño de mascota'
};

export function mapUsuario(u) {
  if (!u) return null;
  return {
    id: u.id,
    username: u.username,
    name: u.nombre,
    nombre: u.nombre,
    email: u.email || '',
    phone: u.telefono || '',
    rut: u.rut || '',
    role: ROL_LABELS[u.rol] || u.rol,
    rol: u.rol,
    active: u.activo !== false
  };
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
  getMe: (token) => request('/auth/me', { token }),
  register: (userData) =>
    request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData)
    })
};

export const serviciosApi = {
  getAll: async () => (await request('/api/servicios')).map(mapServicio),
  getById: async (id) => mapServicio(await request(`/api/servicios/${id}`)),
  create: (data, token) =>
    request('/api/servicios', { method: 'POST', body: JSON.stringify(data), token }),
  update: (id, data, token) =>
    request(`/api/servicios/${id}`, { method: 'PUT', body: JSON.stringify(data), token }),
  delete: (id, token) =>
    request(`/api/servicios/${id}`, { method: 'DELETE', token })
};

export const productosApi = {
  getAll: async () => (await request('/api/productos')).map(mapProducto),
  getCriticos: async (token) =>
    (await request('/api/productos/criticos', { token })).map(mapProducto),
  getById: async (id) => mapProducto(await request(`/api/productos/${id}`)),
  create: async (data, token) =>
    mapProducto(
      await request('/api/productos', {
        method: 'POST',
        body: JSON.stringify(toBackendProducto(data)),
        token
      })
    ),
  update: async (id, data, token) =>
    mapProducto(
      await request(`/api/productos/${id}`, {
        method: 'PUT',
        body: JSON.stringify(toBackendProducto(data)),
        token
      })
    ),
  delete: (id, token) =>
    request(`/api/productos/${id}`, { method: 'DELETE', token })
};

export const citasApi = {
  getAll: async (token) => (await request('/api/citas', { token })).map(mapCita),
  getMisCitas: async (token) =>
    (await request('/api/citas/mis-citas', { token })).map(mapCita),
  create: async (data, token) =>
    mapCita(
      await request('/api/citas', { method: 'POST', body: JSON.stringify(data), token })
    ),
  cambiarEstado: async (id, estado, extra = {}, token) =>
    mapCita(
      await request(`/api/citas/${id}/estado`, {
        method: 'PUT',
        body: JSON.stringify({ estado: String(estado).toUpperCase(), ...extra }),
        token
      })
    ),
  delete: (id, token) => request(`/api/citas/${id}`, { method: 'DELETE', token })
};

export const mascotasApi = {
  getAll: async (token) => (await request('/api/mascotas', { token })).map(mapMascota),
  getMisMascotas: async (token) =>
    (await request('/api/mascotas/mis-mascotas', { token })).map(mapMascota),
  getById: async (id, token) => mapMascota(await request(`/api/mascotas/${id}`, { token })),
  create: async (data, token) =>
    mapMascota(
      await request('/api/mascotas', { method: 'POST', body: JSON.stringify(data), token })
    ),
  update: async (id, data, token) =>
    mapMascota(
      await request(`/api/mascotas/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
        token
      })
    ),
  delete: (id, token) => request(`/api/mascotas/${id}`, { method: 'DELETE', token })
};

export const fichasApi = {
  getAll: (token) => request('/api/fichas', { token }),
  getByMascota: (mascotaId, token) => request(`/api/fichas/mascota/${mascotaId}`, { token }),
  create: (data, token) =>
    request('/api/fichas', { method: 'POST', body: JSON.stringify(data), token })
};

export const ordenesApi = {
  getAll: async (token) => (await request('/api/ordenes', { token })).map(mapOrden),
  create: async (data, token) =>
    mapOrden(
      await request('/api/ordenes', { method: 'POST', body: JSON.stringify(data), token })
    )
};

export const usuariosApi = {
  getAll: async (token) => (await request('/api/usuarios', { token })).map(mapUsuario),
  create: async (data, token) =>
    mapUsuario(
      await request('/api/usuarios', { method: 'POST', body: JSON.stringify(data), token })
    ),
  update: async (id, data, token) =>
    mapUsuario(
      await request(`/api/usuarios/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
        token
      })
    ),
  toggleActivo: async (id, token) =>
    mapUsuario(
      await request(`/api/usuarios/${id}/toggle-activo`, { method: 'PUT', token })
    )
};
