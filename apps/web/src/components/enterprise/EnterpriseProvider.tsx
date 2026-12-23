'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, api, errorMessage } from './client';
import type { SessionInfo, VerificationDraft } from './types';

type Status = 'loading' | 'anonymous' | 'authenticated' | 'unavailable';

interface EnterpriseContextValue {
  status: Status;
  session: SessionInfo | null;
  unavailableMessage: string | null;
  refresh: () => Promise<SessionInfo | null>;
  signOut: () => Promise<void>;
  can: (permission: string) => boolean;
  draft: VerificationDraft | null;
  setDraft: (draft: VerificationDraft | null) => void;
}

const EnterpriseContext = createContext<EnterpriseContextValue | null>(null);

export function EnterpriseProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [unavailableMessage, setUnavailableMessage] = useState<string | null>(null);
  const [draft, setDraft] = useState<VerificationDraft | null>(null);

  const refresh = useCallback(async () => {
    try {
      const data = await api<SessionInfo>('/auth/session');
      setSession(data);
      setStatus('authenticated');
      setUnavailableMessage(null);
      return data;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setSession(null);
        setStatus('anonymous');
        setUnavailableMessage(null);
        return null;
      }
      setSession(null);
      setStatus('unavailable');
      setUnavailableMessage(errorMessage(error));
      return null;
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const signOut = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST', body: {} });
    } catch {
      // Clearing local state is still the right behaviour if the session already expired.
    }
    setSession(null);
    setDraft(null);
    setStatus('anonymous');
  }, []);

  const can = useCallback(
    (permission: string) => {
      if (!session) return false;
      if (session.user.role === 'owner') return true;
      return session.permissions.includes(permission);
    },
    [session],
  );

  const value = useMemo<EnterpriseContextValue>(
    () => ({ status, session, unavailableMessage, refresh, signOut, can, draft, setDraft }),
    [status, session, unavailableMessage, refresh, signOut, can, draft],
  );

  return <EnterpriseContext.Provider value={value}>{children}</EnterpriseContext.Provider>;
}

export function useEnterprise(): EnterpriseContextValue {
  const value = useContext(EnterpriseContext);
  if (!value) throw new Error('useEnterprise must be used inside EnterpriseProvider.');
  return value;
}
