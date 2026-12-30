import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError, request, type Account, type Session } from './api';
import { can } from '../../shared/access/can.mjs';

const storageKey = 'pathfolio.session';
interface SessionContext {
  account: Account | null;
  token: string | null;
  restoring: boolean;
  problem: string;
  resume: () => Promise<void>;
  adopt: (session: Session) => Promise<void>;
  signOut: () => Promise<void>;
  allowed: (...permissions: string[]) => boolean;
}
const Context = createContext<SessionContext | null>(null);

export function SessionProvider({ children }: React.PropsWithChildren) {
  const query = useQueryClient();
  const [account, setAccount] = useState<Account | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [problem, setProblem] = useState('');

  const forget = useCallback(async () => {
    await SecureStore.deleteItemAsync(storageKey);
    setAccount(null);
    setToken(null);
    query.clear();
  }, [query]);

  const resume = useCallback(async () => {
    try {
      const saved = await SecureStore.getItemAsync(storageKey);
      setProblem('');
      if (!saved) return;
      const active = await request<Session>('/api/auth/me', { token: saved });
      if (!active.student) return await forget();
      setToken(saved);
      setAccount(active.student);
    } catch (error) { setProblem(error instanceof Error ? error.message : 'Unable to restore your session.'); }
    finally { setRestoring(false); }
  }, [forget]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => { if (active) return resume(); });
    return () => { active = false; };
  }, [resume]);
  useEffect(() => {
    const expire = (error: unknown) => {
      if (error instanceof ApiError && error.status === 401 && token) void forget().catch(() => setProblem('Could not clear the expired session.'));
      if (error instanceof ApiError && error.code === 'password_change_required') void resume();
    };
    const queries = query.getQueryCache().subscribe(event => {
      if (event.type === 'updated' && event.action.type === 'error') expire(event.action.error);
    });
    const mutations = query.getMutationCache().subscribe(event => {
      if (event.type === 'updated' && event.action.type === 'error') expire(event.action.error);
    });
    return () => { queries(); mutations(); };
  }, [forget, query, resume, token]);

  async function adopt(session: Session) {
    const user = session.student || session.data;
    if (!session.token || !user) throw new Error('Pathfolio did not return an active session.');
    await SecureStore.setItemAsync(storageKey, session.token);
    query.clear();
    setToken(session.token);
    setAccount(user);
  }

  async function signOut() {
    if (token) await request('/api/auth/logout', { token, method: 'POST' });
    await forget();
  }

  return <Context.Provider value={{ account, token, restoring, problem, resume, adopt, signOut,
    allowed: (...permissions) => can(account, ...permissions) }}>{children}</Context.Provider>;
}

export function useSession() {
  const session = useContext(Context);
  if (!session) throw new Error('SessionProvider is required.');
  return session;
}
