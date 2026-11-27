import { describe, it, expect, beforeEach } from 'vitest';
import {
  decodePayload,
  isExpired,
  saveSession,
  readSession,
  clearSession
} from '../auth/session';

function makeToken(username = 'admin', role = 'ADMIN', expSecondsFromNow = 3600) {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const exp = Math.floor(Date.now() / 1000) + expSecondsFromNow;
  const payload = btoa(
    JSON.stringify({
      sub: username,
      rol: role,
      nombre: 'Usuario Prueba',
      email: `${username}@sanmarcos.cl`,
      exp
    })
  );
  return `${header}.${payload}.mockSignatureKey`;
}

function createMockStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear()
  };
}

describe('Módulo de Gestión de Sesión JWT (session.js)', () => {
  it('1. decodePayload extrae correctamente los claims del token JWT', () => {
    const token = makeToken('admin', 'ADMIN', 1800);
    const claims = decodePayload(token);

    expect(claims).not.toBeNull();
    expect(claims.sub).toBe('admin');
    expect(claims.rol).toBe('ADMIN');
    expect(claims.email).toBe('admin@sanmarcos.cl');
    expect(typeof claims.exp).toBe('number');
  });

  it('2. isExpired detecta token vigente vs token expirado', () => {
    const validToken = makeToken('cliente', 'CLIENTE', 3600);
    expect(isExpired(validToken)).toBe(false);

    const expiredToken = makeToken('cliente', 'CLIENTE', -100);
    expect(isExpired(expiredToken)).toBe(true);
  });

  it('3. saveSession almacena la sesión y readSession la recupera al recargar', () => {
    const storage = createMockStorage();
    const token = makeToken('recep', 'RECEPCIONISTA', 3600);

    const ok = saveSession(
      {
        token,
        username: 'recep',
        role: 'RECEPCIONISTA',
        nombre: 'Valeria Muñoz'
      },
      storage
    );

    expect(ok).toBe(true);

    const session = readSession(storage);
    expect(session).not.toBeNull();
    expect(session.username).toBe('recep');
    expect(session.role).toBe('RECEPCIONISTA');
    expect(session.token).toBe(token);
  });

  it('4. readSession descarta y borra automáticamente sesiones expiradas', () => {
    const storage = createMockStorage();
    const token = makeToken('cliente', 'CLIENTE', 2); // 2 segundos

    saveSession({ token, username: 'cliente', role: 'CLIENTE' }, storage);

    // Simulamos que el tiempo actual avanzó 10 segundos
    const futureMs = Date.now() + 10000;
    const session = readSession(storage, futureMs);

    expect(session).toBeNull();
    expect(storage.getItem('vsm.session.ep3')).toBeNull();
  });

  it('5. clearSession remueve los datos de sessionStorage al cerrar sesión', () => {
    const storage = createMockStorage();
    const token = makeToken('admin', 'ADMIN', 3600);

    saveSession({ token, username: 'admin', role: 'ADMIN' }, storage);
    expect(readSession(storage)).not.toBeNull();

    clearSession(storage);
    expect(readSession(storage)).toBeNull();
  });
});
