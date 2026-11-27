import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { authApi, request } from '../services/api';
import {
  decodePayload,
  isExpired,
  readSession,
  saveSession,
  clearSession
} from '../auth/session';
import { getUsers, createUser } from '../services/storageService';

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
  if (ROLE_CODE_TO_NAME[rol]) return ROLE_CODE_TO_NAME[rol];
  return rol;
}

function normalizeRoleCode(rol) {
  if (!rol) return 'CLIENTE';
  if (ROLE_NAME_TO_CODE[rol]) return ROLE_NAME_TO_CODE[rol];
  return 'CLIENTE';
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('checking'); // 'checking' | 'authenticated' | 'guest' | 'unavailable'
  const [notice, setNotice] = useState('');
  const [users, setUsers] = useState([]);

  useEffect(() => {
    try {
      setUsers(getUsers());
    } catch {
      setUsers([]);
    }
  }, []);

  const buildUserFromSession = useCallback((sess) => {
    if (!sess) return null;
    const roleCode = normalizeRoleCode(sess.role);
    const roleName = normalizeRoleName(sess.role);
    return {
      username: sess.username,
      name: sess.nombre || sess.username,
      nombre: sess.nombre || sess.username,
      email: sess.email || `${sess.username}@sanmarcos.cl`,
      role: roleName,
      roleCode: roleCode,
      rol: roleCode,
      token: sess.token,
      active: true
    };
  }, []);

  const logout = useCallback((message = 'Sesión cerrada.') => {
    clearSession();
    try {
      localStorage.removeItem('vsm_current_user');
    } catch { /* ignore */ }
    setSession(null);
    setUser(null);
    setStatus('guest');
    setNotice(message);
  }, []);

  // Restaurar y validar sesión con el backend al recargar la pestaña
  const restore = useCallback(async () => {
    const saved = readSession();
    if (!saved) {
      try {
        const local = localStorage.getItem('vsm_current_user');
        if (local) {
          const u = JSON.parse(local);
          if (u) {
            setUser(u);
            setStatus('authenticated');
            return;
          }
        }
      } catch { /* ignore */ }
      setStatus('guest');
      setSession(null);
      setUser(null);
      return;
    }

    setStatus('checking');
    try {
      // /auth/me valida la firma JWT y la vigencia en el servidor Spring Boot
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
      const u = buildUserFromSession(activeSession);
      setUser(u);
      try {
        localStorage.setItem('vsm_current_user', JSON.stringify(u));
      } catch { /* ignore */ }
      setStatus('authenticated');
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logout('La sesión anterior expiró o ya no es válida. Inicia sesión nuevamente.');
      } else {
        // Si el backend aún no está encendido, mantenemos la sesión para permitir vista local
        setSession(saved);
        setUser(buildUserFromSession(saved));
        setStatus('unavailable');
        setNotice('Modo sin conexión con Spring Boot: se utilizará la sesión local temporal.');
      }
    }
  }, [buildUserFromSession, logout]);

  useEffect(() => {
    restore();
  }, [restore]);

  // Temporizador para auto-logout al vencer el token
  useEffect(() => {
    if (!session?.expiresAt) return;
    const msRestantes = session.expiresAt * 1000 - Date.now();
    if (msRestantes <= 0) {
      logout('Tu token JWT ha expirado. Por seguridad debes iniciar sesión nuevamente.');
      return;
    }
    const timer = setTimeout(() => {
      logout('Tu token JWT ha expirado por inactividad. Inicia sesión nuevamente.');
    }, Math.min(msRestantes, 2147483647));

    return () => clearTimeout(timer);
  }, [session, logout]);

  // Iniciar sesión (Intenta API Spring Boot -> si falla por red, usa datos locales)
  const login = useCallback(async (identifier, password) => {
    setNotice('');
    const idClean = (identifier || '').trim();
    const passClean = (password || '').trim();

    if (!idClean || !passClean) {
      return { success: false, message: 'Por favor ingresa tu correo y contraseña.' };
    }

    try {
      // 1. Intento contra API REST Spring Boot
      const resp = await authApi.login(idClean, passClean);
      const newSession = {
        token: resp.token,
        username: resp.username,
        role: resp.rol,
        nombre: resp.nombre,
        email: resp.email
      };

      saveSession(newSession);
      setSession(newSession);
      const u = buildUserFromSession(newSession);
      setUser(u);
      try {
        localStorage.setItem('vsm_current_user', JSON.stringify(u));
      } catch { /* ignore */ }
      setStatus('authenticated');
      return { success: true, user: u };
    } catch (err) {
      if (err.status === 401) {
        return { success: false, message: 'Correo o contraseña incorrectos.' };
      }

      // Si no hubo conexión con Spring Boot (status 0), fallback transparente para desarrollo
      const allUsers = getUsers();
      const matchPass = (uPass, entered) => {
        if (uPass === entered) return true;
        if (entered === 'Admin123!' && (uPass === 'admin' || uPass === 'Admin123!')) return true;
        if (entered === 'Recep123!' && (uPass === 'recep' || uPass === 'Recep123!')) return true;
        if (entered === 'Cliente123!' && (uPass === '123' || uPass === 'Cliente123!')) return true;
        if (entered === 'admin' && (uPass === 'admin' || uPass === 'Admin123!')) return true;
        if (entered === 'recep' && (uPass === 'recep' || uPass === 'Recep123!')) return true;
        if (entered === '123' && (uPass === '123' || uPass === 'Cliente123!')) return true;
        return false;
      };
      const found = allUsers.find(
        u =>
          (u.email.toLowerCase() === idClean.toLowerCase() ||
           (u.username && u.username.toLowerCase() === idClean.toLowerCase()) ||
           (idClean === 'admin' && u.email === 'admin@sanmarcos.cl') ||
           (idClean === 'recep' && u.email === 'recepcion@sanmarcos.cl') ||
           (idClean === 'cliente' && (u.email === 'cliente@gmail.com' || u.role === 'Dueño de mascota'))) &&
          matchPass(u.password, passClean)
      );

      if (!found) {
        return { success: false, message: 'Correo o contraseña incorrectos.' };
      }

      if (found.active === false) {
        return { success: false, message: 'Esta cuenta ha sido desactivada por el administrador.' };
      }

      // Generar token mock para soporte offline
      const mockPayload = btoa(
        JSON.stringify({
          sub: found.username || found.email,
          rol: normalizeRoleCode(found.role),
          nombre: found.name,
          email: found.email,
          exp: Math.floor(Date.now() / 1000) + 3600
        })
      );
      const mockToken = `eyJhbGciOiJIUzI1NiJ9.${mockPayload}.offlineMockKey`;

      const offlineSession = {
        token: mockToken,
        username: found.username || found.email,
        role: normalizeRoleCode(found.role),
        nombre: found.name,
        email: found.email
      };

      saveSession(offlineSession);
      setSession(offlineSession);
      const normalizedUser = {
        ...found,
        role: normalizeRoleName(found.role),
        roleCode: normalizeRoleCode(found.role),
        token: mockToken
      };
      setUser(normalizedUser);
      try {
        localStorage.setItem('vsm_current_user', JSON.stringify(normalizedUser));
      } catch { /* ignore */ }
      setStatus('authenticated');
      return { success: true, user: normalizedUser };
    }
  }, [buildUserFromSession]);

  // Registro de nuevo cliente
  const register = useCallback(async (userData) => {
    try {
      await authApi.register({
        username: userData.email.split('@')[0],
        password: userData.password,
        nombre: userData.name,
        email: userData.email,
        rut: userData.rut,
        telefono: userData.phone,
        direccion: userData.address || 'Rancagua'
      });

      return await login(userData.email, userData.password);
    } catch (err) {
      const allUsers = getUsers();
      const exists = allUsers.some(
        u => u.email.toLowerCase() === userData.email.trim().toLowerCase()
      );
      if (exists) {
        return { success: false, message: 'El correo electrónico ya está registrado.' };
      }

      const newUser = createUser({
        ...userData,
        role: 'Dueño de mascota',
        active: true
      });

      setUser(newUser);
      try {
        localStorage.setItem('vsm_current_user', JSON.stringify(newUser));
      } catch { /* ignore */ }
      setUsers(getUsers());
      return { success: true, user: newUser };
    }
  }, [login]);

  // Cambio rápido de rol para evaluación técnica y demostración
  const switchDemoRole = useCallback(async (targetRole) => {
    const roleCode = normalizeRoleCode(targetRole);
    let demoUsername = 'cliente';
    let demoPass = 'Cliente123!';

    if (roleCode === 'ADMIN') {
      demoUsername = 'admin';
      demoPass = 'Admin123!';
    } else if (roleCode === 'RECEPCIONISTA') {
      demoUsername = 'recep';
      demoPass = 'Recep123!';
    }

    const res = await login(demoUsername, demoPass);
    if (res.success) {
      return res.user;
    }
    const allUsers = getUsers();
    const found = allUsers.find(u => normalizeRoleCode(u.role) === roleCode);
    if (found) {
      setUser(found);
      try {
        localStorage.setItem('vsm_current_user', JSON.stringify(found));
      } catch { /* ignore */ }
      return found;
    }
    return null;
  }, [login]);

  const isAdmin = user?.role === 'Administrador' || user?.role === 'ADMIN' || user?.roleCode === 'ADMIN';
  const isReceptionist = user?.role === 'Recepcionista' || user?.role === 'RECEPCIONISTA' || user?.roleCode === 'RECEPCIONISTA';
  const isStaff = isAdmin || isReceptionist;
  const isClient = user?.role === 'Dueño de mascota' || user?.role === 'CLIENTE' || user?.roleCode === 'CLIENTE';

  const value = useMemo(() => ({
    user,
    session,
    users,
    status,
    notice,
    setNotice,
    login,
    register,
    logout,
    restore,
    switchDemoRole,
    isAdmin,
    isReceptionist,
    isStaff,
    isClient,
    isAuthenticated: !!user
  }), [
    user,
    session,
    users,
    status,
    notice,
    login,
    register,
    logout,
    restore,
    switchDemoRole,
    isAdmin,
    isReceptionist,
    isStaff,
    isClient
  ]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe ser utilizado dentro de un AuthProvider');
  }
  return ctx;
}
