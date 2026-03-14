/**
 * SOL 返金ロジック（refund）
 *
 * - 本番: バックエンドAPI へのリクエストを想定（エスクロー鍵はアプリに持たない）
 * - テスト: MWA で Transaction を構築し signAndSendTransaction で送信（接続ウォレット＝運営のときのみ有効）
 *
 * エラーハンドリング: ユーザーキャンセル・残高不足・ネットワークタイムアウトを個別に捕捉
 */
import { PublicKey, SystemProgram, Transaction } from '@solana/web3.js';
import { LAMPORTS_PER_SOL } from '@solana/web3.js';
import { getConnection, getSolanaNetwork } from './solana-rpc';
import type { RefundRequest, RefundResult, RefundFailure, RefundErrorCode } from './refund-types';

const NETWORK_TIMEOUT_MS = 60_000;

/** 環境変数で返金API のベースURL（未設定の場合は MWA テスト用フローを使用） */
function getRefundApiBaseUrl(): string | null {
  const url =
    (typeof process !== 'undefined' && (process.env as NodeJS.ProcessEnv & { EXPO_PUBLIC_REFUND_API_URL?: string }).EXPO_PUBLIC_REFUND_API_URL?.trim()) ??
    null;
  return url || null;
}

/**
 * 返金を実行する。EXPO_PUBLIC_REFUND_API_URL が設定されていればバックエンドへ、未設定なら MWA テスト用。
 */
export async function refundSOL(request: RefundRequest): Promise<RefundResult> {
  const baseUrl = getRefundApiBaseUrl();
  if (baseUrl) {
    return refundSOLViaBackend(request, baseUrl);
  }
  return refundSOLViaMWA(request);
}

/** SOL 単位を lamports に変換（返金リクエスト構築用） */
export function solToLamports(sol: number): number {
  return Math.floor(sol * LAMPORTS_PER_SOL);
}

/** バックエンド返金API のレスポンス（本番想定） */
export type RefundApiResponse =
  | { ok: true; signature: string }
  | { ok: false; code: string; message: string };

/**
 * 失敗結果を生成（型安全）
 */
function failure(code: RefundErrorCode, message: string): RefundFailure {
  return { success: false, error: { code, message } };
}

/**
 * 本番想定: バックエンドAPI に返金を依頼する。
 * エスクロー／管理者の秘密鍵はサーバー側でのみ扱い、アプリはリクエストを送るだけ。
 */
export async function refundSOLViaBackend(
  request: RefundRequest,
  apiBaseUrl: string
): Promise<RefundResult> {
  const url = `${apiBaseUrl.replace(/\/$/, '')}/refund`;
  const body = {
    battleId: request.battleId,
    amountLamports: request.amountLamports,
    recipientAddress: request.recipientAddress,
  };

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), NETWORK_TIMEOUT_MS);

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    let data: RefundApiResponse | undefined;
    try {
      const text = await res.text();
      data = text ? (JSON.parse(text) as RefundApiResponse) : undefined;
    } catch {
      data = undefined;
    }

    if (!res.ok) {
      const code = (data && !('ok' in data) ? (data as { code?: string }).code : undefined) ?? 'UNKNOWN';
      const msg =
        (data && typeof (data as { message?: string }).message === 'string')
          ? (data as { message: string }).message
          : `HTTP ${res.status}`;
      const mapped: RefundErrorCode =
        code === 'USER_CANCELLED' || code === 'INSUFFICIENT_BALANCE' || code === 'NETWORK_TIMEOUT'
          ? code
          : 'UNKNOWN';
      return failure(mapped, msg);
    }

    if (data && 'ok' in data && data.ok && typeof data.signature === 'string') {
      return { success: true, signature: data.signature };
    }

    return failure('UNKNOWN', 'Invalid API response');
  } catch (e) {
    if (e instanceof Error) {
      if (e.name === 'AbortError') {
        return failure('NETWORK_TIMEOUT', 'Request timed out. Please try again.');
      }
      const msg = e.message.toLowerCase();
      if (msg.includes('network') || msg.includes('fetch') || msg.includes('timeout')) {
        return failure('NETWORK_TIMEOUT', 'Network error. Check connection and try again.');
      }
      return failure('UNKNOWN', e.message);
    }
    return failure('UNKNOWN', 'Unknown error');
  }
}

/**
 * MWA 経由で返金トランザクションを署名・送信する（テスト用）。
 * 接続中のウォレットが「送金元」となるため、運営／エスクロー用ウォレットで接続している場合のみ有効。
 */
export async function refundSOLViaMWA(request: RefundRequest): Promise<RefundResult> {
  if (!request.battleId?.trim() || request.amountLamports <= 0 || !request.recipientAddress?.trim()) {
    return failure('UNKNOWN', 'Invalid refund request');
  }

  let transactFn: (fn: (wallet: unknown) => Promise<string>) => Promise<string>;
  try {
    const mwa = require('@solana-mobile/mobile-wallet-adapter-protocol-web3js');
    transactFn = mwa.transact;
  } catch {
    return failure('UNKNOWN', 'MWA not available (use development build)');
  }

  type Web3MobileWallet = {
    authorize: (opts: { identity: unknown; chain: string }) => Promise<{ accounts: { address: string | Uint8Array }[] }>;
    signAndSendTransactions: (opts: { transactions: Transaction[] }) => Promise<string[]>;
  };

  const run = async (): Promise<RefundResult> => {
    const conn = getConnection();
    const chain = getSolanaNetwork() === 'devnet' ? 'solana:devnet' : 'solana:mainnet-beta';

    const appUri =
      (typeof process !== 'undefined' && (process.env as NodeJS.ProcessEnv & { EXPO_PUBLIC_APP_URI?: string }).EXPO_PUBLIC_APP_URI?.trim()) ||
      'https://worldshot.app';
    const identity = { name: 'WorldShot', uri: appUri, icon: 'favicon.ico' };

    const signature = await transactFn(async (wallet: unknown) => {
      const w = wallet as Web3MobileWallet;
      const authResult = await w.authorize({ identity, chain });
      const account = authResult.accounts[0];
      if (!account) throw new Error('No account');

      const { Buffer: B } = require('buffer');
      const addrBytes =
        typeof account.address === 'string'
          ? B.from(account.address, 'base64')
          : account.address;
      const fromPubkey = new PublicKey(addrBytes);
      const toPubkey = new PublicKey(request.recipientAddress.trim());

      const transaction = new Transaction();
      const { blockhash } = await conn.getLatestBlockhash();
      transaction.recentBlockhash = blockhash;
      transaction.feePayer = fromPubkey;
      transaction.add(
        SystemProgram.transfer({
          fromPubkey,
          toPubkey,
          lamports: request.amountLamports,
        })
      );

      const sim = await conn.simulateTransaction(transaction);
      const err = sim.value?.err;
      if (err) {
        const msg = typeof err === 'object' ? JSON.stringify(err) : String(err);
        if (msg.includes('insufficient') || msg.includes('0x1') || msg.includes('Insufficient')) {
          throw new Error('INSUFFICIENT_BALANCE');
        }
        throw new Error(msg || 'Simulation failed');
      }

      const signatures = await w.signAndSendTransactions({ transactions: [transaction] });
      if (!signatures[0]) throw new Error('No signature returned');
      return signatures[0];
    });

    return { success: true, signature };
  };

  try {
    const result = await Promise.race<RefundResult>([
      run(),
      new Promise<RefundResult>((resolve) =>
        setTimeout(
          () => resolve(failure('NETWORK_TIMEOUT', 'Transaction timed out. Please try again.')),
          NETWORK_TIMEOUT_MS
        )
      ),
    ]);
    return result;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const lower = msg.toLowerCase();

    if (
      lower.includes('reject') ||
      lower.includes('denied') ||
      lower.includes('cancel') ||
      lower.includes('user declined')
    ) {
      return failure('USER_CANCELLED', 'You cancelled the transaction.');
    }
    if (msg === 'INSUFFICIENT_BALANCE' || lower.includes('insufficient')) {
      return failure('INSUFFICIENT_BALANCE', 'Insufficient balance to send refund.');
    }
    if (msg === 'NETWORK_TIMEOUT' || lower.includes('timeout')) {
      return failure('NETWORK_TIMEOUT', 'Request timed out. Please try again.');
    }

    return failure('UNKNOWN', msg || 'Refund failed.');
  }
}
