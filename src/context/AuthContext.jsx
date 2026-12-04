import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { authApi } from '../services/api';
import {
  decodePayload,
  readSession,
  saveSession,
  clearSession
} from '../auth/session';

const AuthContext = createContext(null);

const ROLE_NAME_TO_CODE = {
  'Administrador': 'ADMIN',
  'Recepcionista': 'RECEPCIONISTA',
  'Dueño de mascota': 'CLIENTE',
  'ADMIN': 'ADMIN',
  'RECEPCIONISTA': 'RECEPCIONISTA',
  'CLIENTE': 'CLIENTE'
};

const ROLE_CODE_TO_NAME = {
  'ADMIN': 'Administrador',
  'RECEPCIONISTA': 'Recepcionista',
  'CLIENTE': 'Dueño de mascota'
};

function normalizeRoleName(rol) {
  if (!rol) return 'Dueño de mascota';
  return ROLE_CODE_TO_NAME[rol] || rol;
}

function normalizeRoleCode(rol) {
  if (!rol) return 'CLIENTE';
  return ROLE_NAME_TO_CODE[rol] || 'CLIENTE';
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('checking'); // 'checking' | 'authenticated' | 'guest' | 'unavailable'
  const [notice, setNotice] = useState('');

  const buildUserFromSession = useCallback((sess) => {
    if (!sess) return null;
    const roleCode = normalizeRoleCode(sess.role);
    const roleName = normalizeRoleName(sess.role);
    return {
      username: sess.username,
      name: sess.nombre || sess.username,
      nombre: sess.nombre || sess.username,
      email: sess.email || '',
      role: roleName,
      roleCode,
      rol: roleCode,
      token: sess.token,
      active: true
    };
  }, []);

  const logout = useCallback((message = '') => {
    clearSession();
    setSession(null);
    setUser(null);
    setStatus('guest');
    setNotice(message);
  }, []);

  // Restaurar y validar sesión real con el backend (/auth/me) al cargar o recargar
  const restore = useCallback(async () => {
    const saved = readSession();
    if (!saved) {
      setStatus('guest');
      setSession(null);
      setUser(null);
      return;
    }

    setStatus('checking');
    try {
      const me = await authApi.getMe(saved.token);
      const activeSession = {
        ...saved,
        username: me.username,
        role: me.rol,
        nombre: me.nombre,
        email: me.email
      };
      saveSession(activeSession);
      setSession(activeSession);
      setUser(buildUserFromSession(activeSession));
      setStatus('authenticated');
      setNotice('');
    } catch (err) {
      clearSession();
      setSession(null);
      setUser(null);
      if (err.status === 401 || err.status === 403) {
        setStatus('guest');
        setNotice('Tu sesión anterior expiró o fue invalidada. Inicia sesión nuevamente.');
      } else {
        setStatus('unavailable');
        setNotice(
          'No se pudo verificar tu sesión porque el servidor backend no responde. Inicia sesión cuando el servicio esté disponible.'
        );
      }
    }
  }, [buildUserFromSession]);

  useEffect(() => {
    restore();
  }, [restore]);

  // Auto-logout al vencer la expiración del JWT
  useEffect(() => {
    if (!session?.expiresAt) return;
    const msRestantes = session.expiresAt * 1000 - Date.now();
    if (msRestantes <= 0) {
      logout('Tu sesión JWT ha expirado. Por seguridad debes iniciar sesión nuevamente.');
      return;
    }
    const timer = setTimeout(() => {
      logout('Tu sesión JWT ha expirado. Inicia sesión nuevamente.');
    }, Math.min(msRestantes, 2147483647));

    return () => clearTimeout(timer);
  }, [session, logout]);

  // Autenticación real contra Spring Boot POST /auth/login
  const login = useCallback(
    async (identifier, password) => {
      setNotice('');
      const idClean = (identifier || '').trim();
      const passClean = (password || '').trim();

      if (!idClean || !passClean) {
        return { success: false, message: 'Por favor ingresa tu correo o usuario y contraseña.' };
      }

      try {
        const resp = await authApi.login(idClean, passClean);
        const claims = decodePayload(resp.token);
        const newSession = {
          token: resp.token,
          username: resp.username || claims?.sub,
          role: resp.rol || claims?.rol,
          nombre: resp.nombre || claims?.nombre || resp.username,
          email: resp.email || claims?.email || ''
        };

        if (!saveSession(newSession)) {
          return {
            success: false,
            message: 'El servidor devolvió un token inválido o expirado.'
          };
        }

        const persisted = readSession() || newSession;
        setSession(persisted);
        const u = buildUserFromSession(persisted);
        setUser(u);
        setStatus('authenticated');
        return { success: true, user: u };
      } catch (err) {
        if (err.status === 401 || err.status === 403) {
          return { success: false, message: 'Correo o contraseña incorrectos.' };
        }
        return {
          success: false,
          message:
            err.message ||
            'No fue posible conectar con el servidor de autenticación. Intenta nuevamente más tarde.'
        };
      }
    },
    [buildUserFromSession]
  );

  // Registro real contra Spring Boot POST /auth/register
  const register = useCallback(
    async (userData) => {
      try {
        await authApi.register({
          username: userData.email.split('@')[0],
          password: userData.password,
          nombre: userData.name,
          email: userData.email,
          rut: userData.rut,
          telefono: userData.phone
        });

        return await login(userData.email, userData.password);
      } catch (err) {
        return {
          success: false,
          message:
            err.message ||
            'No se pudo completar el registro en el servidor. Verifica tu conexión e inténtalo nuevamente.'
        };
      }
    },
    [login]
  );

  const isAdmin =
    user?.role === 'Administrador' || user?.role === 'ADMIN' || user?.roleCode === 'ADMIN';
  const isReceptionist =
    user?.role === 'Recepcionista' ||
    user?.role === 'RECEPCIONISTA' ||
    user?.roleCode === 'RECEPCIONISTA';
  const isStaff = isAdmin || isReceptionist;
  const isClient =
    user?.role === 'Dueño de mascota' || user?.role === 'CLIENTE' || user?.roleCode === 'CLIENTE';

  const value = useMemo(
    () => ({
      user,
      session,
      token: session?.token || null,
      status,
      notice,
      setNotice,
      login,
      register,
      logout,
      restore,
      isAdmin,
      isReceptionist,
      isStaff,
      isClient,
      isAuthenticated: !!user && !!session?.token
    }),
    [user, session, status, notice, login, register, logout, restore, isAdmin, isReceptionist, isStaff, isClient]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe ser utilizado dentro de un AuthProvider');
  }
  return ctx;
}
