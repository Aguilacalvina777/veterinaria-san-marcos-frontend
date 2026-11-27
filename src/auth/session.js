/**
 * Gestión de sesión y persistencia en sessionStorage para la evaluación EP3.
 * Veterinaria San Marcos - DSY1104 Desarrollo Fullstack II
 * 
 * Conserva la sesión al recargar la pestaña en el navegador y comprueba
 * la expiración del token JWT en el cliente.
 */

const SESSION_KEY = 'vsm.session.ep3';

function storageDefault() {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

/**
 * Decodifica el payload en Base64Url de un JWT sin validar su firma en cliente.
 * La validación criptográfica siempre le corresponde al backend Spring Boot.
 */
export function decodePayload(token) {
  try {
    if (typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '=')));
  } catch {
    return null;
  }
}

/**
 * Verifica si el token ha expirado según el claim 'exp'.
 */
export function isExpired(token, nowMs = Date.now()) {
  const payload = decodePayload(token);
  return !payload || !Number.isFinite(payload.exp) || payload.exp * 1000 <= nowMs;
}

/**
 * Guarda la sesión validada en sessionStorage.
 */
export function saveSession(session, storage = storageDefault()) {
  if (!storage || !session?.token || isExpired(session.token)) return false;
  const payload = decodePayload(session.token);
  const safe = {
    token: session.token,
    username: String(session.username ?? payload?.sub ?? ''),
    role: String(session.role ?? payload?.rol ?? ''),
    nombre: String(session.nombre ?? payload?.nombre ?? ''),
    email: String(session.email ?? payload?.email ?? ''),
    expiresAt: payload?.exp || Math.floor((Date.now() + 3600000) / 1000)
  };
  try {
    storage.setItem(SESSION_KEY, JSON.stringify(safe));
    return true;
  } catch {
    return false;
  }
}

/**
 * Recupera la sesión desde sessionStorage verificando que no haya expirado.
 */
export function readSession(storage = storageDefault(), nowMs = Date.now()) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s?.token || isExpired(s.token, nowMs)) {
      storage.removeItem(SESSION_KEY);
      return null;
    }
    return s;
  } catch {
    try {
      storage.removeItem(SESSION_KEY);
    } catch {
      /* almacenamiento deshabilitado */
    }
    return null;
  }
}

/**
 * Elimina la sesión de sessionStorage (cierre de sesión).
 */
export function clearSession(storage = storageDefault()) {
  try {
    storage?.removeItem(SESSION_KEY);
  } catch {
    /* sin almacenamiento */
  }
}
