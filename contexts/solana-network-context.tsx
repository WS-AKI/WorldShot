/**
 * Solana ネットワーク切り替え（Mainnet-beta / Devnet）
 *
 * - デフォルトは Mainnet-beta。選択は AsyncStorage に永続化する。
 * - スイッチ切り替えと同時に lib/solana-rpc の getConnection() が参照する
 *   endpoint が devnet / mainnet-beta に切り替わる（グローバルな Connection が瞬時に切り替わる）。
 * - ネットワーク切り替え時はウォレットセッションを切断し、再接続を促すこと（Profile の Switch で実施）。
 */
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SolanaNetwork } from '@/lib/solana-rpc';
import { setSolanaNetwork, hydrateSolanaNetwork } from '@/lib/solana-rpc';

const STORAGE_KEY = 'worldshot_solana_network';

type SolanaNetworkContextType = {
  network: SolanaNetwork;
  setNetwork: (n: SolanaNetwork) => void;
  isDevnet: boolean;
  /** ネットワーク切り替え後、残高などを再取得するために呼ぶ */
  refreshTrigger: number;
};

const SolanaNetworkContext = createContext<SolanaNetworkContextType | null>(null);

const DEFAULT_NETWORK: SolanaNetwork = 'mainnet-beta';

export function SolanaNetworkProvider({ children }: { children: React.ReactNode }) {
  const [network, setNetworkState] = useState<SolanaNetwork>(DEFAULT_NETWORK);
  const [ready, setReady] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((value) => {
        if (cancelled) return;
        const n = (value === 'devnet' ? 'devnet' : 'mainnet-beta') as SolanaNetwork;
        hydrateSolanaNetwork(n);
        setNetworkState(n);
        setSolanaNetwork(n);
      })
      .catch(() => {
        if (!cancelled) {
          hydrateSolanaNetwork(DEFAULT_NETWORK);
          setSolanaNetwork(DEFAULT_NETWORK);
        }
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setNetwork = useCallback((n: SolanaNetwork) => {
    setSolanaNetwork(n);
    setNetworkState(n);
    setRefreshTrigger((t) => t + 1);
    AsyncStorage.setItem(STORAGE_KEY, n).catch(() => {});
  }, []);

  const value: SolanaNetworkContextType = {
    network: ready ? network : DEFAULT_NETWORK,
    setNetwork,
    isDevnet: (ready ? network : DEFAULT_NETWORK) === 'devnet',
    refreshTrigger,
  };

  return (
    <SolanaNetworkContext.Provider value={value}>
      {children}
    </SolanaNetworkContext.Provider>
  );
}

export function useSolanaNetwork() {
  const ctx = useContext(SolanaNetworkContext);
  if (!ctx) throw new Error('useSolanaNetwork must be used within SolanaNetworkProvider');
  return ctx;
}
