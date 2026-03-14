/**
 * 運営者専用: 管理者ウォレットアドレス
 * このアドレスで接続した場合のみ ADMIN タブを表示し、メンテ中でも操作可能
 * .env の EXPO_PUBLIC_ADMIN_ADDRESS で上書き可能（未設定時は下記のデフォルト）
 */
export const ADMIN_ADDRESS =
  (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_ADMIN_ADDRESS?.trim()) ||
  'DqYK2V28zmRVYnDdxiy1Pv7B85zxdLMTRfksthFLaGPa';

/**
 * 運営ウォレット: 手数料（チーム作成費・バトル参加費）をプールするプロフィールのアドレス
 * .env の EXPO_PUBLIC_OPERATOR_WALLET_ADDRESS で本番アドレスに差し替え可能。未設定時はダミー（加算スキップ）。
 */
export const OPERATOR_WALLET_ADDRESS =
  (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_OPERATOR_WALLET_ADDRESS?.trim()) ||
  'OperatorWallet_Dummy_SKR_Pool_Address';
