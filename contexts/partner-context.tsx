/**
 * アクティブ相棒（Active Partner）の管理
 * - 複数体所持の中から「相棒」として選ばれた1体のIDを保持
 * - ウォレットごとに AsyncStorage で永続化
 */
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY_PREFIX = '@worldshot_active_monster_';

type PartnerContextValue = {
  activeMonsterId: string | null;
  setActiveMonsterId: (id: string | null) => void;
};

const PartnerContext = createContext<PartnerContextValue | null>(null);

type PartnerProviderProps = {
  children: React.ReactNode;
  walletAddress?: string | null;
};

export function PartnerProvider({ children, walletAddress: walletProp }: PartnerProviderProps) {
  const [activeMonsterId, setActiveMonsterIdState] = useState<string | null>(null);
  const walletAddress = walletProp ?? null;

  const loadStored = useCallback(async (addr: string) => {
    try {
      const key = `${STORAGE_KEY_PREFIX}${addr}`;
      const value = await AsyncStorage.getItem(key);
      setActiveMonsterIdState(value ?? null);
    } catch {
      setActiveMonsterIdState(null);
    }
  }, []);

  useEffect(() => {
    if (walletAddress?.trim()) {
      loadStored(walletAddress.trim());
    } else {
      setActiveMonsterIdState(null);
    }
  }, [walletAddress, loadStored]);

  const setActiveMonsterId = useCallback(
    async (id: string | null) => {
      setActiveMonsterIdState(id);
      const addr = walletAddress ?? '';
      if (!addr) return;
      try {
        const key = `${STORAGE_KEY_PREFIX}${addr}`;
        if (id == null) {
          await AsyncStorage.removeItem(key);
        } else {
          await AsyncStorage.setItem(key, id);
        }
      } catch {
        // ignore
      }
    },
    [walletAddress]
  );

  const value: PartnerContextValue = {
    activeMonsterId,
    setActiveMonsterId,
  };

  return <PartnerContext.Provider value={value}>{children}</PartnerContext.Provider>;
}

export function usePartner() {
  const ctx = useContext(PartnerContext);
  if (!ctx) throw new Error('usePartner must be used within PartnerProvider');
  return ctx;
}
