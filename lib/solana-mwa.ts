/**
 * Solana Mobile Stack (SMS) - Mobile Wallet Adapter 連携
 * Saga / Seeker dApp Store 向け
 *
 * ネイティブモジュールがない場合でもクラッシュしないよう安全にラップ
 */
import { Buffer } from 'buffer';
import {
  Connection,
  PublicKey,
  Transaction,
  SystemProgram,
  LAMPORTS_PER_SOL,
} from '@solana/web3.js';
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
  console.log('[solana-mwa] MWA module loaded successfully');
} catch (e) {
  console.warn('[solana-mwa] MWA module not available (native build required). Wallet features disabled.');
  MWA_AVAILABLE = false;
}

// ---------------------------------------------------------
// 設定
// ---------------------------------------------------------
const NETWORK = 'https://api.devnet.solana.com';
export const connection = new Connection(NETWORK, 'confirmed');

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

export const APP_IDENTITY = {
  name: 'WorldShot',
  uri: 'https://worldshot.app',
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

// ---------------------------------------------------------
// ウォレット接続（MWA authorize）
// ---------------------------------------------------------
export async function connectWallet(
  storedAuthToken?: string
): Promise<ConnectResult> {
  if (!transact) {
    console.warn('[solana-mwa] connectWallet called but MWA not available');
    return { status: 'error', address: null, message: 'MWA module not available (use development build with native modules)' };
  }

  try {
    const authResult = await transact(async (wallet: Web3MobileWallet) => {
      return await wallet.authorize({
        identity: APP_IDENTITY,
        chain: 'solana:devnet',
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
// SOL 残高取得
// ---------------------------------------------------------
export async function getSolBalance(address: string): Promise<number> {
  try {
    const pubkey = new PublicKey(address);
    const balance = await connection.getBalance(pubkey);
    return balance / LAMPORTS_PER_SOL;
  } catch {
    return 0;
  }
}

// ---------------------------------------------------------
// Seeker Coin (SKR) 残高取得（SPL トークン）
// ---------------------------------------------------------
export async function getSkrBalance(address: string): Promise<number> {
  try {
    const owner = new PublicKey(address);
    const accounts = await connection.getParsedTokenAccountsByOwner(owner, {
      mint: SKR_MINT,
    });

    if (!accounts.value.length) return 0;

    let total = 0;
    for (const { info } of accounts.value) {
      const amount = (info as { tokenAmount?: { uiAmount: number | null } }).tokenAmount?.uiAmount;
      if (amount != null) total += amount;
    }
    return total;
  } catch {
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
    console.warn('[solana-mwa] createAndSignTransaction called but MWA not available');
    throw new Error('MWA module not available (use development build with native modules)');
  }

  const signature = await transact(async (wallet: Web3MobileWallet) => {
    const authResult = await wallet.authorize({
      identity: APP_IDENTITY,
      chain: 'solana:devnet',
    });

    const account = authResult.accounts[0];
    if (!account) throw new Error('No account');

    const addrBytes =
      typeof account.address === 'string'
        ? Buffer.from(account.address, 'base64')
        : (account.address as Uint8Array);
    const fromPubkey = new PublicKey(addrBytes);

    const { blockhash } = await connection.getLatestBlockhash();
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

      console.log('[solana-mwa] SOL transfer:', {
        to: TREASURY_WALLET_ADDRESS,
        amountSol: params.amount,
        lamports,
        network: NETWORK,
      });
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

      console.log('[solana-mwa] SKR transfer:', {
        to: TREASURY_WALLET_ADDRESS,
        amountSkr: params.amount,
        amountBaseUnits: amountBaseUnits.toString(),
        network: NETWORK,
      });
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

  const signature = await transact(async (wallet: Web3MobileWallet) => {
    const authResult = await wallet.authorize({
      identity: APP_IDENTITY,
      chain: 'solana:devnet',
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
    const { blockhash } = await connection.getLatestBlockhash();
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
