/**
 * 返金（refund）の型定義
 * クリーンアーキテクチャ: ドメイン型はここに集約し、インフラ層が実装に依存する
 */

/** 返金リクエスト（バックエンドAPI または MWA テスト用の共通入力） */
export type RefundRequest = {
  /** 対象バトルID（API の冪等性・検証用） */
  battleId: string;
  /** 返金額（lamports） */
  amountLamports: number;
  /** 返金先ウォレットアドレス（キャンセルしたユーザー） */
  recipientAddress: string;
};

/** 返金失敗の種別（UI で適切なメッセージを出すため） */
export type RefundErrorCode =
  | 'USER_CANCELLED'
  | 'INSUFFICIENT_BALANCE'
  | 'NETWORK_TIMEOUT'
  | 'UNKNOWN';

export type RefundFailure = {
  success: false;
  error: {
    code: RefundErrorCode;
    message: string;
  };
};

export type RefundSuccess = {
  success: true;
  signature: string;
};

/** 返金結果（型安全な Discriminated Union） */
export type RefundResult = RefundSuccess | RefundFailure;

export function isRefundSuccess(r: RefundResult): r is RefundSuccess {
  return r.success === true;
}

export function isRefundFailure(r: RefundResult): r is RefundFailure {
  return r.success === false;
}
