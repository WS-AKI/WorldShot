/**
 * GameConfig - クリーンアーキテクチャに基づくゲーム設定
 *
 * - 型安全な設定型定義
 * - 将来的にバックエンドから取得する可能性を考慮した設計
 * - アドレスは環境変数 (process.env) で上書き可能
 */

// ---------------------------------------------------------
// 環境変数から読み込むアドレス（const で単一責任）
// ---------------------------------------------------------

const getEnvAdminAddress = (): string => {
  if (typeof process === 'undefined') return DEFAULT_ADMIN_ADDRESS;
  const env = process.env as NodeJS.ProcessEnv & { EXPO_PUBLIC_ADMIN_ADDRESS?: string };
  const value = env.EXPO_PUBLIC_ADMIN_ADDRESS?.trim();
  return value ?? DEFAULT_ADMIN_ADDRESS;
};

const DEFAULT_ADMIN_ADDRESS = 'DqYK2V28zmRVYnDdxiy1Pv7B85zxdLMTRfksthFLaGPa';

/** 管理者アドレス（ビルド時・実行時に env から解決。テストでは差し替え可能） */
export const ADMIN_ADDRESS: string = getEnvAdminAddress();

// ---------------------------------------------------------
// 型定義（拡張時はここにフィールドを追加）
// ---------------------------------------------------------

/** 勝者報酬と手数料の内訳（将来的にバックエンドの reward_distribution とマッピング可能） */
export type RewardDistribution = {
  /** 勝者に支払う額 (SKR) */
  winner: number;
  /** 手数料として運営が取る額 (SKR) */
  fee: number;
};

/** ゲーム設定の不変スナップショット（バックエンド取得時もこの型で正規化） */
export type GameConfig = {
  /** デフォルトエントリー料（単一ティア時。複数ティアは entryFeeByTier で拡張可能） */
  entryFee: number;
  /** 管理者ウォレットアドレス（Admin タブ表示判定に使用） */
  adminAddress: string;
  /** 報酬配分 */
  rewardDistribution: RewardDistribution;
};

// ---------------------------------------------------------
// デフォルト設定（将来的にバックエンドから取得した値で上書きする想定）
// ---------------------------------------------------------

export const DEFAULT_GAME_CONFIG: GameConfig = {
  entryFee: 500,
  adminAddress: ADMIN_ADDRESS,
  rewardDistribution: {
    winner: 180,
    fee: 20,
  },
} as const;

/** アプリ全体で参照するゲーム設定のデフォルト（上書きしない場合はこれを使用） */
export function getDefaultGameConfig(): GameConfig {
  return { ...DEFAULT_GAME_CONFIG, adminAddress: getEnvAdminAddress() };
}

// ---------------------------------------------------------
// 金銭ルール（constants/GameRules.ts を 1 か所にまとめるため re-export）
// ---------------------------------------------------------
export { GAME_RULES } from '../../constants/GameRules';
