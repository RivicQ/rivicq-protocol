'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { generateKeyPair, type AttributeVaultEntry, type Credential } from '@rivicq/protocol-core';

export interface WalletCredential {
  id: string;
  templateId: string;
  label: string;
  createdAt: string;
  credential: Credential;
  vault: AttributeVaultEntry[];
}

interface WalletContextValue {
  holder: { publicKey: string; privateKey: string } | null;
  credentials: WalletCredential[];
  selectedCredentialId: string | null;
  selectCredential: (id: string | null) => void;
  addCredential: (entry: Omit<WalletCredential, 'id' | 'createdAt'>) => WalletCredential;
  removeCredential: (id: string) => void;
  resetWallet: () => void;
}

const WalletContext = createContext<WalletContextValue | null>(null);

/**
 * In-memory session wallet. Holder private keys, credential vaults and
 * presentations never touch localStorage, cookies or the network. A page
 * refresh intentionally discards the wallet.
 */
export function WalletProvider({ children }: { children: ReactNode }) {
  const [holder, setHolder] = useState<{ publicKey: string; privateKey: string } | null>(null);
  const [credentials, setCredentials] = useState<WalletCredential[]>([]);
  const [selectedCredentialId, setSelectedCredentialId] = useState<string | null>(null);

  useEffect(() => {
    if (!holder) setHolder(generateKeyPair());
  }, [holder]);

  const addCredential = useCallback((entry: Omit<WalletCredential, 'id' | 'createdAt'>): WalletCredential => {
    const created: WalletCredential = {
      ...entry,
      id: `wc_${crypto.randomUUID()}`,
      createdAt: new Date().toISOString(),
    };
    setCredentials((current) => [created, ...current]);
    setSelectedCredentialId(created.id);
    return created;
  }, []);

  const removeCredential = useCallback((id: string) => {
    setCredentials((current) => current.filter((entry) => entry.id !== id));
    setSelectedCredentialId((current) => (current === id ? null : current));
  }, []);

  const resetWallet = useCallback(() => {
    setCredentials([]);
    setSelectedCredentialId(null);
    setHolder(generateKeyPair());
  }, []);

  const value = useMemo<WalletContextValue>(
    () => ({
      holder,
      credentials,
      selectedCredentialId,
      selectCredential: setSelectedCredentialId,
      addCredential,
      removeCredential,
      resetWallet,
    }),
    [holder, credentials, selectedCredentialId, addCredential, removeCredential, resetWallet],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletContextValue {
  const context = useContext(WalletContext);
  if (!context) throw new Error('useWallet must be used inside WalletProvider.');
  return context;
}
