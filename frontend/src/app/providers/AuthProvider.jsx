import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { authApi } from '../services/authApi';
import { signOutFirebase } from '../services/firebaseAuth';

// Initial session reads can share a short-lived request. Explicit refreshes
// (including those after profile saves) must fetch fresh student data.
const ME_CACHE_TTL_MS = 60_000;

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const meCacheRef = useRef({ at: 0, promise: null });

  const refresh = useCallback(async ({ force = true } = {}) => {
    const cache = meCacheRef.current;
    const now = Date.now();
    const useCached = !force && cache.promise && now - cache.at < ME_CACHE_TTL_MS;
    if (!useCached) {
      cache.at = now;
      cache.promise = authApi.me();
    }
    const pending = cache.promise;
    try {
      const data = await pending;
      setStudent(data.student);
      return data.student;
    } catch {
      if (cache.promise === pending) cache.promise = null;
      setStudent(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh({ force: false }); }, [refresh]);

  const studentId = student?.id;
  useEffect(() => {
    if (!studentId) return;
    let active = true;
    async function checkAccess() {
      try {
        const { student: current } = await authApi.me();
        if (!active) return;
        setStudent(previous => {
          if (previous?.id !== studentId) return previous;
          if (!current || current.id !== previous.id || current.mustChangePassword !== previous.mustChangePassword) return current;
          const sameRole = JSON.stringify(current.role) === JSON.stringify(previous.role);
          const samePermissions = JSON.stringify(current.permissions) === JSON.stringify(previous.permissions);
          return sameRole && samePermissions ? previous : { ...previous, role: current.role, permissions: current.permissions, isAdmin: current.isAdmin, isRecruiter: current.isRecruiter };
        });
      } catch { /* a transient connection failure should not interrupt editing */ }
    }
    const timer = window.setInterval(checkAccess, 60_000);
    window.addEventListener('focus', checkAccess);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('focus', checkAccess); };
  }, [studentId]);

  const login = async (email, password) => {
    const data = await authApi.login(email, password);
    meCacheRef.current = { at: Date.now(), promise: Promise.resolve({ student: data.student }) };
    setStudent(data.student);
    return data.student;
  };

  const loginWithFirebase = async idToken => {
    const data = await authApi.firebaseLogin(idToken);
    meCacheRef.current = { at: Date.now(), promise: Promise.resolve({ student: data.student }) };
    setStudent(data.student);
    return data.student;
  };

  const loginWithEmailLink = async token => {
    const data = await authApi.verifyEmailLink(token);
    meCacheRef.current = { at: Date.now(), promise: Promise.resolve({ student: data.student }) };
    setStudent(data.student);
    return data.student;
  };

  const logout = async () => {
    await Promise.allSettled([authApi.logout(), signOutFirebase()]);
    meCacheRef.current = { at: Date.now(), promise: null };
    setStudent(null);
  };

  return (
    <AuthContext.Provider value={{ student, loading, login, loginWithFirebase, loginWithEmailLink, logout, refresh, authenticated: Boolean(student) }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
