/**
 * Solana Mobile Stack (SMS) - Mobile Wallet Adapter 連携
 * Saga / Seeker dApp Store 向け
 *
 * ネイティブモジュールがない場合でもクラッシュしないよう安全にラップ
 */
import { Buffer } from 'buffer';
import {
  PublicKey,
  Transaction,
  SystemProgram,
  LAMPORTS_PER_SOL,
} from '@solana/web3.js';
import { getConnection, getSolanaNetwork } from './solana-rpc';
import { SKR_MINT_ADDRESS } from '../constants/tokens';

// React Native / Expo 環境では Node.js のグローバル Buffer がないため、
// @solana/spl-token など Buffer に依存するライブラリ用に polyfill を設定する
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(global as any).Buffer = (global as any).Buffer || Buffer;

// ---------------------------------------------------------
// SPL Token 用のモジュールを require で読み込み（Buffer polyfill 適用後）
// ---------------------------------------------------------
// eslint-disable-next-line @typescript-eslint/no-var-requires
const splToken: typeof import('@solana/spl-token') = require('@solana/spl-token');
const { createTransferInstruction, getAssociatedTokenAddress } = splToken;

// ---------------------------------------------------------
// MWA モジュールを安全に読み込み
// ---------------------------------------------------------
let transact: typeof import('@solana-mobile/mobile-wallet-adapter-protocol-web3js').transact | null = null;
type Web3MobileWallet = import('@solana-mobile/mobile-wallet-adapter-protocol-web3js').Web3MobileWallet;

let MWA_AVAILABLE = false;

try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const mwa = require('@solana-mobile/mobile-wallet-adapter-protocol-web3js');
  transact = mwa.transact;
  MWA_AVAILABLE = true;
  if (typeof __DEV__ !== 'undefined' && __DEV__) console.log('[solana-mwa] MWA module loaded successfully');
} catch (e) {
  if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('[solana-mwa] MWA module not available (native build required). Wallet features disabled.');
  MWA_AVAILABLE = false;
}

// ---------------------------------------------------------
// 設定（接続先は solana-rpc の getConnection() で動的に切り替え）
// ---------------------------------------------------------
/** 互換用: 初回ロード時の getConnection() を返す。動的切り替え時は getConnection() を利用すること */
export function getConnectionCompat() {
  return getConnection();
}

/**
 * 運営ウォレット（エントリー料・トークン受取先）
 * Devnet 利用時は送信元・送信先とも Devnet のアドレスである必要があります。
 * 開発者が意図したアドレスかログで確認してください。
 */
export const TREASURY_WALLET_ADDRESS = 'DqYK2V28zmRVYnDdxiy1Pv7B85zxdLMTRfksthFLaGPa';
const ADMIN_WALLET = new PublicKey(TREASURY_WALLET_ADDRESS);

// Seeker トークン (SKR) Mint / Token Program
export const SKR_MINT = new PublicKey(SKR_MINT_ADDRESS);
export const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');

// MWA identity: URI は .env の EXPO_PUBLIC_APP_URI で差し替え可能（dApp Store 本番用）
const APP_URI =
  (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_APP_URI?.trim()) || 'https://worldshot.app';

export const APP_IDENTITY = {
  name: 'WorldShot',
  uri: APP_URI,
  icon: 'favicon.ico',
};

export type ConnectResult =
  | { status: 'success'; address: string; authToken?: string }
  | { status: 'error'; address: null; message?: string };

/**
 * MWA が利用可能かどうかを返す
 */
export function isMwaAvailable(): boolean {
  return MWA_AVAILABLE;
}

/** デモ用メッセージ（Seed Vault 起動演出で署名させるテキスト） */
const DEMO_AUTH_MESSAGE = 'Authenticating for Demo...';

/**
 * デモモード用: MWA transact 内で「メッセージ署名」のみ実行し、Seed Vault 起動・指紋認証の演出を行う。
 * ブロックチェーンへのトランザクション送信は行わない。署名完了後に resolve する。
 * ユーザーがキャンセルした場合は reject する。
 */
export async function signMessageForDemo(): Promise<void> {
  if (!transact) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('[solana-mwa] signMessageForDemo called but MWA not available');
    throw new Error('MWA module not available (use development build with native modules)');
  }

  const chain = getSolanaNetwork() === 'devnet' ? 'solana:devnet' : 'solana:mainnet-beta';
  const messageBytes = new TextEncoder().encode(DEMO_AUTH_MESSAGE);

  await transact(async (wallet: Web3MobileWallet) => {
    const authResult = await wallet.authorize({
      identity: APP_IDENTITY,
      chain,
    });
    const account = authResult.accounts[0];
    if (!account) throw new Error('No account returned');

    const addressBase64 =
      typeof account.address === 'string'
        ? account.address
        : Buffer.from(account.address as Uint8Array).toString('base64');

    await wallet.signMessages({
      addresses: [addressBase64],
      payloads: [messageBytes],
    });
  });
}

// ---------------------------------------------------------
// ウォレット接続（MWA authorize）
// ---------------------------------------------------------
export async function connectWallet(
  storedAuthToken?: string
): Promise<ConnectResult> {
  if (!transact) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('[solana-mwa] connectWallet called but MWA not available');
    return { status: 'error', address: null, message: 'MWA module not available (use development build with native modules)' };
  }

  const chain = getSolanaNetwork() === 'devnet' ? 'solana:devnet' : 'solana:mainnet-beta';
  try {
    const authResult = await transact(async (wallet: Web3MobileWallet) => {
      return await wallet.authorize({
        identity: APP_IDENTITY,
        chain,
        ...(storedAuthToken ? { auth_token: storedAuthToken } : {}),
      });
    });

    const account = authResult.accounts[0];
    if (!account) {
      return { status: 'error', address: null, message: 'No account returned' };
    }

    // MWA returns address as Base64; decode to bytes then to base58
    const addrBytes =
      typeof account.address === 'string'
        ? Buffer.from(account.address, 'base64')
        : (account.address as Uint8Array);
    const address = new PublicKey(addrBytes).toBase58();

    return {
      status: 'success',
      address,
      authToken: authResult.auth_token,
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error('Wallet connect error:', e);
    return { status: 'error', address: null, message };
  }
}

// ---------------------------------------------------------
// 残高キャッシュ（429 レート制限対策: 短時間の重複リクエストを削減）
// ---------------------------------------------------------
const BALANCE_CACHE_TTL_MS = 30_000; // 30秒（429 対策で RPC 呼び出しを削減）
let balanceCache: {
  sol: { address: string; value: number; at: number };
  skr: { address: string; value: number; at: number };
} = { sol: { address: '', value: 0, at: 0 }, skr: { address: '', value: 0, at: 0 } };

function getCachedSol(address: string): number | null {
  if (balanceCache.sol.address === address && Date.now() - balanceCache.sol.at < BALANCE_CACHE_TTL_MS) {
    return balanceCache.sol.value;
  }
  return null;
}
function setCachedSol(address: string, value: number): void {
  balanceCache.sol = { address, value, at: Date.now() };
}
function getCachedSkr(address: string): number | null {
  if (balanceCache.skr.address === address && Date.now() - balanceCache.skr.at < BALANCE_CACHE_TTL_MS) {
    return balanceCache.skr.value;
  }
  return null;
}
function setCachedSkr(address: string, value: number): void {
  balanceCache.skr = { address, value, at: Date.now() };
}

// ---------------------------------------------------------
// SOL 残高取得
// ---------------------------------------------------------
export async function getSolBalance(address: string): Promise<number> {
  const cached = getCachedSol(address);
  if (cached !== null) return cached;
  try {
    const conn = getConnection();
    const pubkey = new PublicKey(address);
    const balance = await conn.getBalance(pubkey);
    const sol = balance / LAMPORTS_PER_SOL;
    setCachedSol(address, sol);
    return sol;
  } catch (e) {
    if (e instanceof Error && (e.message?.includes('429') || (e as { httpStatus?: number }).httpStatus === 429)) {
      if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('[solana-mwa] RPC rate limited (429). Set EXPO_PUBLIC_SOLANA_RPC_* for a dedicated RPC.');
    }
    return 0;
  }
}

// ---------------------------------------------------------
// Seeker Coin (SKR) 残高取得（SPL トークン）
// ---------------------------------------------------------
export async function getSkrBalance(address: string): Promise<number> {
  const cached = getCachedSkr(address);
  if (cached !== null) return cached;
  try {
    const conn = getConnection();
    const owner = new PublicKey(address);
    const accounts = await conn.getParsedTokenAccountsByOwner(owner, {
      mint: SKR_MINT,
    });

    if (!accounts.value.length) {
      setCachedSkr(address, 0);
      return 0;
    }

    let total = 0;
    for (const { account } of accounts.value) {
      const parsed = (account.data as { parsed?: { info?: { tokenAmount?: { uiAmount: number | null } } } })?.parsed;
      const amount = parsed?.info?.tokenAmount?.uiAmount;
      if (amount != null) total += amount;
    }
    setCachedSkr(address, total);
    return total;
  } catch (e) {
    if (e instanceof Error && (e.message?.includes('429') || (e as { httpStatus?: number }).httpStatus === 429)) {
      if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('[solana-mwa] RPC rate limited (429). Set EXPO_PUBLIC_SOLANA_RPC_* for a dedicated RPC.');
    }
    return 0;
  }
}

// ---------------------------------------------------------
// エントリー料支払い（SOL / SKR 送金 → 署名・送信）
// ---------------------------------------------------------
export type PaymentCurrency = 'SOL' | 'SKR';

export async function createAndSignTransaction(params: {
  currency: PaymentCurrency;
  /** SOL の場合: SOL 単位 / SKR の場合: トークン枚数（例: 500 SKR） */
  amount: number;
}): Promise<string> {
  if (!transact) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('[solana-mwa] createAndSignTransaction called but MWA not available');
    throw new Error('MWA module not available (use development build with native modules)');
  }

  const chain = getSolanaNetwork() === 'devnet' ? 'solana:devnet' : 'solana:mainnet-beta';
  const signature = await transact(async (wallet: Web3MobileWallet) => {
    const authResult = await wallet.authorize({
      identity: APP_IDENTITY,
      chain,
    });

    const account = authResult.accounts[0];
    if (!account) throw new Error('No account');

    const addrBytes =
      typeof account.address === 'string'
        ? Buffer.from(account.address, 'base64')
        : (account.address as Uint8Array);
    const fromPubkey = new PublicKey(addrBytes);

    const conn = getConnection();
    const { blockhash } = await conn.getLatestBlockhash();
    const transaction = new Transaction();
    transaction.recentBlockhash = blockhash;
    transaction.feePayer = fromPubkey;

    if (params.currency === 'SOL') {
      const lamports = Math.floor(params.amount * LAMPORTS_PER_SOL);
      transaction.add(
        SystemProgram.transfer({
          fromPubkey,
          toPubkey: ADMIN_WALLET,
          lamports,
        })
      );

      if (typeof __DEV__ !== 'undefined' && __DEV__) console.log('[solana-mwa] SOL transfer:', { to: TREASURY_WALLET_ADDRESS, amountSol: params.amount, lamports, network: getSolanaNetwork() });
    } else {
      // SKR (SPL トークン) 送金
      // NOTE: SKR の decimals を 9 前提として amount を変換（必要なら on-chain 情報で読み替える）
      const fromTokenAccount = await getAssociatedTokenAddress(SKR_MINT, fromPubkey);
      const toTokenAccount = await getAssociatedTokenAddress(SKR_MINT, ADMIN_WALLET);
      const amountBaseUnits = BigInt(Math.floor(params.amount)) * BigInt(1_000_000_000); // 9 decimals 前提

      transaction.add(
        createTransferInstruction(
          fromTokenAccount,
          toTokenAccount,
          fromPubkey,
          amountBaseUnits,
          [],
          TOKEN_PROGRAM_ID,
        )
      );

      if (typeof __DEV__ !== 'undefined' && __DEV__) console.log('[solana-mwa] SKR transfer:', { to: TREASURY_WALLET_ADDRESS, amountSkr: params.amount, amountBaseUnits: amountBaseUnits.toString(), network: getSolanaNetwork() });
    }

    const signatures = await wallet.signAndSendTransactions({
      transactions: [transaction],
    });
    if (!signatures[0]) throw new Error('No signature returned');
    return signatures[0];
  });

  return signature;
}

// ---------------------------------------------------------
// Devnet 専用: Test SOL Airdrop（requestAirdrop）
// Devnet のときのみ UI から呼び出す想定
// ---------------------------------------------------------
export async function requestAirdrop(address: string): Promise<string> {
  if (getSolanaNetwork() !== 'devnet') {
    throw new Error('Airdrop is only available on Devnet');
  }
  const conn = getConnection();
  const pubkey = new PublicKey(address);
  const sig = await conn.requestAirdrop(pubkey, 1 * LAMPORTS_PER_SOL);
  await conn.confirmTransaction(sig, 'confirmed');
  return sig;
}

// ---------------------------------------------------------
// Admin: 任意アドレスへ SKR を送金（Devnet 用・審査員・テスト用 Airdrop）
// 接続中のウォレット（Admin）から toAddress へオンチェーン送金
// ---------------------------------------------------------
export async function transferSkrToAddress(toAddress: string, amount: number): Promise<string> {
  if (!transact) {
    throw new Error('MWA module not available (use development build with native modules)');
  }
  const to = toAddress?.trim();
  if (!to || amount <= 0) {
    throw new Error('Invalid address or amount');
  }

  const chain = getSolanaNetwork() === 'devnet' ? 'solana:devnet' : 'solana:mainnet-beta';
  const signature = await transact(async (wallet: Web3MobileWallet) => {
    const authResult = await wallet.authorize({
      identity: APP_IDENTITY,
      chain,
    });

    const account = authResult.accounts[0];
    if (!account) throw new Error('No account');

    const addrBytes =
      typeof account.address === 'string'
        ? Buffer.from(account.address, 'base64')
        : (account.address as Uint8Array);
    const fromPubkey = new PublicKey(addrBytes);
    const toPubkey = new PublicKey(to);

    const fromTokenAccount = await getAssociatedTokenAddress(SKR_MINT, fromPubkey);
    const toTokenAccount = await getAssociatedTokenAddress(SKR_MINT, toPubkey);
    const amountBaseUnits = BigInt(Math.floor(amount)) * BigInt(1_000_000_000);

    const transaction = new Transaction();
    const conn = getConnection();
    const { blockhash } = await conn.getLatestBlockhash();
    transaction.recentBlockhash = blockhash;
    transaction.feePayer = fromPubkey;
    transaction.add(
      createTransferInstruction(
        fromTokenAccount,
        toTokenAccount,
        fromPubkey,
        amountBaseUnits,
        [],
        TOKEN_PROGRAM_ID,
      )
    );

    const signatures = await wallet.signAndSendTransactions({
      transactions: [transaction],
    });
    if (!signatures[0]) throw new Error('No signature returned');
    return signatures[0];
  });

  return signature;
}
