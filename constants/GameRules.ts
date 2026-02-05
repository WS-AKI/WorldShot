/**
 * ゲームの金銭ルール（アプリ全体で参照）
 */
export const GAME_RULES = {
  /** チーム作成にかかる SKR */
  TEAM_CREATION_FEE: 500,
  /** バトル参加費 (SKR) - 旧ロジック互換用（将来削除予定） */
  BATTLE_ENTRY_FEE: 100,
  /** 勝者の報酬（手数料等を差し引いた額） */
  WINNER_REWARD: 180,
  /** ジャッジ1回あたりの報酬 (SKR) */
  VOTE_REWARD: 1,
} as const;

// ---------------------------------------------------------
// トークン単位・エントリー価格（開発用）
// ---------------------------------------------------------

/** SKR の decimals（SPL トークン側の定義を前提に 9） */
export const SKR_DECIMALS = 9;

/**
 * SOL払いの場合のエントリー価格（SOL単位）
 * 🧪 開発用: 最小単位 1 lamport (= 0.000000001 SOL)
 */
export const ENTRY_FEE_SOL = {
  STREET: 0.000000001,
  GALLERY: 0.000000001,
  PREMIUM: 0.000000001,

  // 🚀 本番用メモ (Street=0.01SOL, Gallery=0.05SOL, Premium=0.1SOL想定)
  // STREET: 0.01,
  // GALLERY: 0.05,
  // PREMIUM: 0.10,
} as const;

/**
 * SKR払いの場合のエントリー価格（「人間が見る値」）
 * 🧪 開発用: 1 raw unit (= 10^-9 SKR) まで落としたテスト価格
 */
export const ENTRY_FEE_SKR = {
  STREET: 0.000000001,
  GALLERY: 0.000000001,
  PREMIUM: 0.000000001,

  // 🚀 本番用メモ (ユーザー指定)
  // STREET: 500,
  // GALLERY: 2500,
  // PREMIUM: 5000,
} as const;
