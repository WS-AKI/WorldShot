import React, { createContext, useContext, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ADMIN_ADDRESS } from '@/constants/admin';
import { DEMO_INITIAL_SKR, DEMO_WALLET_ADDRESS, IS_DEMO_MODE, INITIAL_SKR_GRANT_AMOUNT } from '@/src/config/gameConfig';
import {
  connectWallet as mwaConnectWallet,
  getSolBalance,
  getSkrBalance,
} from '@/lib/solana-mwa';
import { getProfile, upsertProfile, incrementProfileSkr } from '@/lib/supabase-profiles';

const WALLET_AUTH_STORAGE_KEY = '@worldshot_wallet_auth';
const INITIAL_SKR_GRANT_FLAG_PREFIX = '@worldshot_initial_skr_granted_';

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

/**
 * 初回ログイン時のみ 1000 SKR を付与。AsyncStorage で二重配布を防止。
 * IS_DEMO_MODE の有無に関わらず実行し、残高 0 を防ぐ。
 */
async function tryInitialSkrGrant(
  walletAddress: string,
  setSkrBalance: (fn: (prev: number) => number) => void
): Promise<void> {
  const key = INITIAL_SKR_GRANT_FLAG_PREFIX + walletAddress;
  try {
    const already = await AsyncStorage.getItem(key);
    if (already === '1') return;
    const profile = await getProfile(walletAddress);
    if (!profile) await upsertProfile({ wallet_address: walletAddress });
    const ok = await incrementProfileSkr(walletAddress, INITIAL_SKR_GRANT_AMOUNT);
    if (ok) {
      setSkrBalance((prev) => prev + INITIAL_SKR_GRANT_AMOUNT);
      await AsyncStorage.setItem(key, '1');
    }
  } catch (e) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('[WalletContext] tryInitialSkrGrant failed:', e);
  }
}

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
      if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('[WalletContext] refreshBalances failed:', e);
    }
  }, [walletAddress]);

  const connectWallet = useCallback(
    async (explicitAuthToken?: string): Promise<{ ok: boolean; message?: string }> => {
      if (IS_DEMO_MODE) {
        setWalletAddress(DEMO_WALLET_ADDRESS);
        setSkrBalance(DEMO_INITIAL_SKR);
        void tryInitialSkrGrant(DEMO_WALLET_ADDRESS, setSkrBalance);
        return { ok: true };
      }
      const tokenToUse = explicitAuthToken ?? (await AsyncStorage.getItem(WALLET_AUTH_STORAGE_KEY).catch(() => null)) ?? undefined;
      const result = await mwaConnectWallet(tokenToUse);
      if (result.status === 'success' && result.address) {
        setWalletAddress(result.address);
        if (result.authToken) {
          await AsyncStorage.setItem(WALLET_AUTH_STORAGE_KEY, result.authToken).catch(() => {});
        }
        try {
          const [sol, skr] = await Promise.all([
            getSolBalance(result.address),
            getSkrBalance(result.address),
          ]);
          setSolBalance(sol);
          setSkrBalance(skr);
        } catch (e) {
          if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('[WalletContext] initial balance fetch failed:', e);
        }
        void tryInitialSkrGrant(result.address, setSkrBalance);
        return { ok: true };
      }
      return {
        ok: false,
        message: result.status === 'error' ? (result.message ?? 'Connection failed') : 'Connection failed',
      };
    },
    []
  );

  const disconnectWallet = useCallback(() => {
    setWalletAddress(null);
    setSolBalance(0);
    setSkrBalance(0);
    void AsyncStorage.removeItem(WALLET_AUTH_STORAGE_KEY).catch(() => {});
  }, []);

  const refreshBalancesStable = useCallback(async () => {
    if (!walletAddress?.trim()) return;
    if (IS_DEMO_MODE) return;
    try {
      const [sol, skr] = await Promise.all([
        getSolBalance(walletAddress),
        getSkrBalance(walletAddress),
      ]);
      setSolBalance(sol);
      setSkrBalance(skr);
    } catch (e) {
      if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('[WalletContext] refreshBalances failed:', e);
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
