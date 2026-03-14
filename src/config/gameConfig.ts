// src/config/gameConfig.ts

// ▼ true: ハッカソン用デモモード (爆速・確定演出)
// ▼ false: 本番モード (通常確率・コストあり)
export const IS_DEMO_MODE = true;

/** デモモード時の初期SKR（所持モンスターは0匹のまま、初回無料ガチャからスタートするため資金を確保） */
export const DEMO_INITIAL_SKR = 5000;

/** デモモード時に MWA を呼ばずに使う仮アドレス（接続エラー・署名フリーズを防ぐ） */
export const DEMO_WALLET_ADDRESS = 'demo-worldshot-local';

/** 初回ログイン時・デモチャージボタンで付与する SKR 量（審査員がトークン不足にならないよう） */
export const INITIAL_SKR_GRANT_AMOUNT = 1000;

/** Imprinting Hatch: この日数以上「登録」とみなすと isAncient の対象（デモ用・本番では profiles.created_at 等と比較） */
export const USER_REGISTRATION_DAYS = 7;

export const GAME_SETTINGS = {
  // ガチャ演出: デモなら「金(Legendary)」確定、本番ならランダム
  force_legendary_animation: IS_DEMO_MODE,

  // 進化コスト: デモなら0〜1、本番なら正規コスト
  evolution_cost: IS_DEMO_MODE ? 1 : 500,

  // 育成速度: デモなら一瞬で進化可能
  growth_speed_multiplier: IS_DEMO_MODE ? 100 : 1,
};

/** 属性ごとの表示名・成体種（命名ロジック: BABY → [Element] Hatchling, ADULT → [Element] [Species]） */
export const MONSTER_TYPES: Record<string, { element: string; species: string }> = {
  EGG: { element: 'Egg', species: 'Egg' },
  FIRE: { element: 'Fire', species: 'Dragon' },
  WATER: { element: 'Water', species: 'Serpent' },
  EARTH: { element: 'Earth', species: 'Beast' },
  FOREST: { element: 'Forest', species: 'Beast' },
  SHADOW: { element: 'Shadow', species: 'Phantom' },
  LIGHT: { element: 'Light', species: 'Phoenix' },
  THUNDER: { element: 'Thunder', species: 'Storm' },
  DARK: { element: 'Dark', species: 'Wraith' },
};
