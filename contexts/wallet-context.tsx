import React, { createContext, useContext, useState, useCallback } from 'react';
import { ADMIN_ADDRESS } from '@/constants/admin';
import {
  connectWallet as mwaConnectWallet,
  getSolBalance,
  getSkrBalance,
} from '@/lib/solana-mwa';

type WalletContextType = {
  walletAddress: string | null;
  setWalletAddress: (address: string | null) => void;
  isAdmin: boolean;
  solBalance: number;
  skrBalance: number;
  setSkrBalance: (balance: number | ((prev: number) => number)) => void;
  /** 本番: MWA で Phantom 等と接続し、アドレスと残高をセット */
  connectWallet: (storedAuthToken?: string) => Promise<{ ok: boolean; message?: string }>;
  /** 接続解除（アドレス・残高をクリア） */
  disconnectWallet: () => void;
  /** チェーンから SOL/SKR 残高を再取得して state に反映 */
  refreshBalances: () => Promise<void>;
};

const WalletContext = createContext<WalletContextType | null>(null);

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [solBalance, setSolBalance] = useState(0);
  const [skrBalance, setSkrBalance] = useState(0);
  const isAdmin = walletAddress === ADMIN_ADDRESS;

  const refreshBalances = useCallback(async () => {
    if (!walletAddress?.trim()) {
      setSolBalance(0);
      setSkrBalance(0);
      return;
    }
    try {
      const [sol, skr] = await Promise.all([
        getSolBalance(walletAddress),
        getSkrBalance(walletAddress),
      ]);
      setSolBalance(sol);
      setSkrBalance(skr);
    } catch (e) {
      console.warn('[WalletContext] refreshBalances failed:', e);
    }
  }, [walletAddress]);

  const connectWallet = useCallback(
    async (storedAuthToken?: string): Promise<{ ok: boolean; message?: string }> => {
      const result = await mwaConnectWallet(storedAuthToken);
      if (result.status === 'success' && result.address) {
        setWalletAddress(result.address);
        try {
          const [sol, skr] = await Promise.all([
            getSolBalance(result.address),
            getSkrBalance(result.address),
          ]);
          setSolBalance(sol);
          setSkrBalance(skr);
        } catch (e) {
          console.warn('[WalletContext] initial balance fetch failed:', e);
        }
        return { ok: true };
      }
      return {
        ok: false,
        message: result.status === 'error' ? (result.message ?? '接続に失敗しました') : '接続に失敗しました',
      };
    },
    []
  );

  const disconnectWallet = useCallback(() => {
    setWalletAddress(null);
    setSolBalance(0);
    setSkrBalance(0);
  }, []);

  const refreshBalancesStable = useCallback(async () => {
    if (!walletAddress?.trim()) return;
    try {
      const [sol, skr] = await Promise.all([
        getSolBalance(walletAddress),
        getSkrBalance(walletAddress),
      ]);
      setSolBalance(sol);
      setSkrBalance(skr);
    } catch (e) {
      console.warn('[WalletContext] refreshBalances failed:', e);
    }
  }, [walletAddress]);

  return (
    <WalletContext.Provider
      value={{
        walletAddress,
        setWalletAddress,
        isAdmin,
        solBalance,
        skrBalance,
        setSkrBalance,
        connectWallet,
        disconnectWallet,
        refreshBalances: refreshBalancesStable,
      }}>
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet must be used within WalletProvider');
  return ctx;
}
