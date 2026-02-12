/**
 * Solana RPC / Connection の動的切り替え（Mainnet-beta / Devnet）
 * デフォルトは Mainnet-beta。ネットワーク変更時は Connection が正しく切り替わる。
 */
import { Connection } from '@solana/web3.js';

export type SolanaNetwork = 'mainnet-beta' | 'devnet';

// 公式 RPC は 429 が出やすいため、未設定時は Ankr のパブリック RPC を使用（レート制限が緩い）
const DEFAULT_MAINNET_RPC = 'https://rpc.ankr.com/solana';

/** Devnet 用 RPC フォールバック（先頭から順に試す。Network request failed 時に次へ切り替え） */
const DEVNET_RPC_FALLBACKS = [
  'https://api.devnet.solana.com',
  'https://rpc.ankr.com/solana_devnet',
];
let devnetFallbackIndex = 0;

function getEnvRpc(network: SolanaNetwork): string | undefined {
  if (typeof globalThis !== 'undefined' && 'expo' in (globalThis as object)) {
    const c = (globalThis as { expo?: { constants?: { expoConfig?: { extra?: Record<string, string> } } } }).expo;
    const extra = c?.constants?.expoConfig?.extra;
    if (extra) {
      if (network === 'mainnet-beta') return extra.EXPO_PUBLIC_SOLANA_RPC_MAINNET;
      return extra.EXPO_PUBLIC_SOLANA_RPC_DEVNET;
    }
  }
  // Expo 49+ では process.env に EXPO_PUBLIC_* が注入される場合あり
  const env = (typeof process !== 'undefined' ? process.env : {}) as Record<string, string | undefined>;
  if (network === 'mainnet-beta') return env.EXPO_PUBLIC_SOLANA_RPC_MAINNET;
  return env.EXPO_PUBLIC_SOLANA_RPC_DEVNET;
}

export function getRpcEndpoint(network: SolanaNetwork): string {
  if (network === 'devnet') {
    const envUrl = getEnvRpc(network);
    if (envUrl?.trim()) return envUrl.trim();
    return DEVNET_RPC_FALLBACKS[devnetFallbackIndex] ?? DEVNET_RPC_FALLBACKS[0];
  }
  const url = getEnvRpc(network);
  if (url?.trim()) return url.trim();
  return DEFAULT_MAINNET_RPC;
}

/**
 * Devnet 接続失敗時に呼ぶ。キャッシュを破棄し、次のフォールバック RPC に切り替える。
 * 次回 getConnection() で新しい URL が使われる。
 */
export function clearDevnetConnectionAndAdvanceFallback(): void {
  connectionCache.devnet = null;
  const next = (devnetFallbackIndex + 1) % DEVNET_RPC_FALLBACKS.length;
  devnetFallbackIndex = next;
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.log('[solana-rpc] devnet fallback to index', next, DEVNET_RPC_FALLBACKS[next]);
  }
}

// モジュール内で現在のネットワークと Connection キャッシュを保持
let currentNetwork: SolanaNetwork = 'mainnet-beta';
const connectionCache: { mainnet: Connection | null; devnet: Connection | null } = {
  mainnet: null,
  devnet: null,
};

export function setSolanaNetwork(network: SolanaNetwork): void {
  if (currentNetwork === network) return;
  currentNetwork = network;
  if (typeof __DEV__ !== 'undefined' && __DEV__) console.log('[solana-rpc] network set to', network, getRpcEndpoint(network));
}

export function getSolanaNetwork(): SolanaNetwork {
  return currentNetwork;
}

/**
 * 現在のネットワークに対応した Connection を返す。
 * ネットワークごとに1インスタンスをキャッシュし、切り替え時も正しく返す。
 */
export function getConnection(): Connection {
  if (currentNetwork === 'mainnet-beta') {
    if (!connectionCache.mainnet) {
      connectionCache.mainnet = new Connection(getRpcEndpoint('mainnet-beta'), 'confirmed');
    }
    return connectionCache.mainnet;
  }
  if (!connectionCache.devnet) {
    connectionCache.devnet = new Connection(getRpcEndpoint('devnet'), 'confirmed');
  }
  return connectionCache.devnet;
}

/**
 * 永続化されたネットワークを復元する際に呼ぶ。アプリ起動時に Context から呼ばれる。
 */
export function hydrateSolanaNetwork(network: SolanaNetwork): void {
  currentNetwork = network;
}
