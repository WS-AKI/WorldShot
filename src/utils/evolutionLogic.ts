/**
 * シーカーシステム：確定進化ロジック（Proof of Play + 写真起爆）
 * ランダム排出を排除。プレイスタイルで種族分岐、写真で進化起爆。Math.random() は一切使用しない。
 *
 * 命名規則: {属性}_{種族ID}_{段階} 例: fire_01_n, fire_02_r, water_01_sr
 */

// =============================================================================
// 1. 型（Types）と定数
// =============================================================================

/** モンスターの属性（写真判定結果）。大文字は判定用・小文字はID用 */
export type MonsterAttribute =
  | 'FIRE'
  | 'WATER'
  | 'EARTH'
  | 'LIGHT'
  | 'DARK'
  | 'MYSTERY';

/** 進化段階（新ID形式）。n → r → sr → ur */
export type EvolutionStage = 'n' | 'r' | 'sr' | 'ur';

/** 旧形式の段階（後方互換用） */
export type MonsterStage = 'EGG' | 'N' | 'R' | 'SR' | 'UR';

/** 新形式の段階順序 */
const EVOLUTION_STAGE_ORDER: EvolutionStage[] = ['n', 'r', 'sr', 'ur'];

const MONSTER_ATTRIBUTES: MonsterAttribute[] = ['FIRE', 'WATER', 'EARTH', 'LIGHT', 'DARK', 'MYSTERY'];

/** 内部用: 手動選択時の URI プレフィックス */
export const INTERNAL_ATTRIBUTE_PREFIX = 'internal://attribute/';

import { getDominantColorFromUri, rgbToElement, type HatchElement } from '@/lib/hatch-color';

/** プレイスタイルに基づく初期モンスター用のユーザー統計 */
export type UserPlayStats = {
  battleCount: number;
  judgeCount: number;
};

/** 進化試行の結果 */
export type EvolutionAttemptResult = {
  success: boolean;
  nextMonsterId?: string;
  message: string;
};

// =============================================================================
// 進化時 SKR コスト（進化サービス手数料・段階別）
// =============================================================================

// =============================================================================
// バッジ進化システム（Proof of Play）
// =============================================================================

/** バッジ種別（バトルランク対応） */
export type BadgeType = 'normal' | 'silver' | 'gold';

/** バッジ保持数 */
export type EvolutionBadges = {
  normal: number;
  silver: number;
  gold: number;
};

/** 段階ごとのバッジ進化要件 */
export type BadgeRequirement = {
  /** バッジ合計枚数（normal + silver + gold） */
  totalMin: number;
  /** silver 以上（silver + gold）の最低枚数。0 = 不問 */
  silverPlusMin: number;
  /** gold のみの最低枚数。0 = 不問 */
  goldMin: number;
};

/**
 * 各段階の進化に必要なバッジ要件。
 * - n → r : ANY バッジ 5 枚合計（STREET のみでも OK）
 * - r → sr: 合計 8 枚、うち silver+ 3 枚以上（GALLERY / MUSEUM 参加必須）
 * - sr → ur: 合計 10 枚、うち gold 5 枚以上（MUSEUM 参加必須）
 */
export const EVOLUTION_BADGE_REQUIREMENT: Record<EvolutionStage, BadgeRequirement | null> = {
  n:  { totalMin: 5,  silverPlusMin: 0, goldMin: 0 },
  r:  { totalMin: 8,  silverPlusMin: 3, goldMin: 0 },
  sr: { totalMin: 10, silverPlusMin: 0, goldMin: 5 },
  ur: null,
};

/**
 * デモモード用: バッジ 1 枚で進化可能にする閾値（全段階共通）。
 */
export const EVOLUTION_BADGE_REQUIREMENT_DEMO: BadgeRequirement = {
  totalMin: 1,
  silverPlusMin: 0,
  goldMin: 0,
};

/**
 * 現在のバッジ保持数と段階から進化可能か判定する。
 * @param badges 現在のバッジ保持数
 * @param currentStage 現在の段階（n / r / sr / ur）
 * @param isDemoMode デモモード時は閾値を緩和
 * @returns { eligible: boolean; reason: string }
 */
export function checkBadgeEligible(
  badges: EvolutionBadges | null | undefined,
  currentStage: EvolutionStage,
  isDemoMode = false
): { eligible: boolean; reason: string } {
  if (currentStage === 'ur') {
    return { eligible: false, reason: 'already_max' };
  }
  const req = isDemoMode
    ? EVOLUTION_BADGE_REQUIREMENT_DEMO
    : EVOLUTION_BADGE_REQUIREMENT[currentStage];
  if (!req) {
    return { eligible: false, reason: 'already_max' };
  }
  const b: EvolutionBadges = badges ?? { normal: 0, silver: 0, gold: 0 };
  const total = (b.normal ?? 0) + (b.silver ?? 0) + (b.gold ?? 0);
  const silverPlus = (b.silver ?? 0) + (b.gold ?? 0);
  const gold = b.gold ?? 0;

  if (total < req.totalMin) {
    return {
      eligible: false,
      reason: `need_total:${req.totalMin - total}`,
    };
  }
  if (silverPlus < req.silverPlusMin) {
    return {
      eligible: false,
      reason: `need_silver:${req.silverPlusMin - silverPlus}`,
    };
  }
  if (gold < req.goldMin) {
    return {
      eligible: false,
      reason: `need_gold:${req.goldMin - gold}`,
    };
  }
  return { eligible: true, reason: 'ok' };
}

/** 段階ごとの進化コスト（SKR）。N→R, R→SR, SR→UR の手数料。 */
export const EVOLUTION_COST = {
  /** N → R 進化時の SKR */
  N_TO_R: 10,
  /** R → SR 進化時の SKR */
  R_TO_SR: 50,
  /** SR → UR 進化時の SKR */
  SR_TO_UR: 100,
} as const;

/**
 * 指定モンスターが次の段階に進化する際に必要な SKR を返す。
 * 既に UR または不正な ID の場合は 0。
 */
export function getEvolutionCost(currentMonsterId: string): number {
  const parsed = parseEvolutionMonsterId(currentMonsterId);
  if (!parsed) return 0;
  const stageIndex = EVOLUTION_STAGE_ORDER.indexOf(parsed.stage);
  if (stageIndex < 0 || stageIndex >= EVOLUTION_STAGE_ORDER.length - 1) return 0;
  switch (parsed.stage) {
    case 'n': return EVOLUTION_COST.N_TO_R;
    case 'r': return EVOLUTION_COST.R_TO_SR;
    case 'sr': return EVOLUTION_COST.SR_TO_UR;
    case 'ur': return 0;
    default: return 0;
  }
}

/**
 * 進化に必要な残高をチェックする。
 * @returns canAfford: 残高が十分なら true / required: 必要な SKR（0 の場合は進化不可＝既に UR 等）
 */
export function canAffordEvolution(skrBalance: number, currentMonsterId: string): { canAfford: boolean; required: number } {
  const required = getEvolutionCost(currentMonsterId);
  if (required <= 0) return { canAfford: false, required: 0 };
  return {
    canAfford: Number(skrBalance) >= required,
    required,
  };
}

// =============================================================================
// 2. 新ID形式 ⇔ レジストリ形式の変換
// 新形式: fire_01_n  レジストリ: n_fire_01（既存アセット・DB互換）
// =============================================================================

/**
 * 新形式IDをレジストリ形式に変換（DB・画像解決用）
 * fire_01_n → n_fire_01
 */
export function toRegistryMonsterId(evolutionId: string): string {
  const parsed = parseEvolutionMonsterId(evolutionId);
  if (!parsed) return evolutionId;
  return `${parsed.stage}_${parsed.attribute}_${parsed.speciesId}`;
}

/**
 * レジストリ形式を新形式に変換
 * n_fire_01 → fire_01_n
 */
export function fromRegistryMonsterId(registryId: string): string {
  const s = (registryId ?? '').trim().toLowerCase();
  if (!s) return '';
  const parts = s.split('_');
  if (parts.length < 3) return registryId;
  const [stage, attribute, speciesId] = parts;
  if (!stage || !attribute || !speciesId) return registryId;
  return `${attribute}_${speciesId}_${stage}`;
}

/**
 * 新形式IDを分解する。既にレジストリ形式（n_fire_01）の場合は新形式に直してから解析。
 */
export function parseEvolutionMonsterId(monsterId: string): { attribute: string; speciesId: string; stage: EvolutionStage } | null {
  let id = (monsterId ?? '').trim().toLowerCase();
  if (!id) return null;
  if (id.includes('_') && id.length >= 6) {
    const parts = id.split('_');
    if (parts.length >= 3) {
      const first = parts[0];
      if (first === 'n' || first === 'r' || first === 'sr' || first === 'ur') {
        id = `${parts[1]}_${parts[2]}_${first}`;
      }
    }
  }
  const segments = id.split('_');
  if (segments.length < 3) return null;
  const attribute = segments[0];
  const speciesId = segments[1];
  const stage = segments[2] as EvolutionStage;
  if (!EVOLUTION_STAGE_ORDER.includes(stage)) return null;
  return { attribute, speciesId, stage };
}

// =============================================================================
// 3. 写真から属性を判定（色ベース・賭博法対応）
// =============================================================================

/** HatchElement（hatch-color）→ MonsterAttribute のマッピング */
const HATCH_ELEMENT_TO_ATTRIBUTE: Record<HatchElement, MonsterAttribute> = {
  FIRE: 'FIRE',
  WATER: 'WATER',
  LIGHT: 'LIGHT',
  DARK: 'DARK',
  THUNDER: 'EARTH',
  FOREST: 'EARTH',
  SHADOW: 'DARK',
};

/**
 * 写真URIから属性を判定（同期）。内部URI（internal://attribute/X）専用。
 * 実写真の file/content URI の場合は determineAttributeFromPhotoAsync を使うこと。
 */
export function determineAttributeFromPhoto(photoUri: string): MonsterAttribute {
  const uri = (photoUri ?? '').trim();
  if (!uri) {
    throw new Error('photoUri must not be empty');
  }
  if (uri.startsWith(INTERNAL_ATTRIBUTE_PREFIX)) {
    const attr = uri.slice(INTERNAL_ATTRIBUTE_PREFIX.length).trim().toUpperCase();
    if (attr === 'THUNDER') return 'EARTH';
    if (MONSTER_ATTRIBUTES.includes(attr as MonsterAttribute)) return attr as MonsterAttribute;
  }
  throw new Error('Use determineAttributeFromPhotoAsync for real photo URIs (color-based detection).');
}

/**
 * 写真URIから属性を判定（非同期）。色解析で決定論的に判定（賭博法対応）。
 * 内部URIの場合は同期で返す。実写真の場合は getDominantColorFromUri + rgbToElement で判定。
 */
export async function determineAttributeFromPhotoAsync(photoUri: string): Promise<MonsterAttribute> {
  const uri = (photoUri ?? '').trim();
  if (!uri) {
    throw new Error('photoUri must not be empty');
  }
  if (uri.startsWith(INTERNAL_ATTRIBUTE_PREFIX)) {
    const attr = uri.slice(INTERNAL_ATTRIBUTE_PREFIX.length).trim().toUpperCase();
    if (attr === 'THUNDER') return 'EARTH';
    if (MONSTER_ATTRIBUTES.includes(attr as MonsterAttribute)) return attr as MonsterAttribute;
    return 'FIRE';
  }
  const rgb = await getDominantColorFromUri(uri);
  const element = rgbToElement(rgb);
  return HATCH_ELEMENT_TO_ATTRIBUTE[element] ?? 'MYSTERY';
}

// =============================================================================
// 4. 孵化ロジック（属性＝写真、種族＝プレイスタイル）
// =============================================================================

/**
 * デモモードで孵化するモンスターを属性に応じて5種に限定する。
 * dark_01, earth_02, fire_02, water_02, light_02 のいずれか。
 */
const DEMO_HATCH_MONSTER_IDS: Record<string, string> = {
  fire: 'fire_02_n',
  water: 'water_02_n',
  earth: 'earth_02_n',
  light: 'light_02_n',
  dark: 'dark_01_n',
  thunder: 'earth_02_n',
  mystery: 'fire_02_n',
};

/**
 * 属性・userStats・デモモードから初期モンスターID（新形式）を返す。
 * 種族: battleCount >= judgeCount なら 01、否則 02。デモ時は属性に応じた固定ID。
 */
export function getInitialMonsterIdFromAttribute(
  attribute: MonsterAttribute,
  userStats: UserPlayStats,
  isDemoMode?: boolean
): string {
  const attributeLower = attribute.toLowerCase();
  if (isDemoMode) {
    const demoId = DEMO_HATCH_MONSTER_IDS[attributeLower] ?? DEMO_HATCH_MONSTER_IDS.fire;
    return demoId;
  }
  const battleCount = Number(userStats?.battleCount) || 0;
  const judgeCount = Number(userStats?.judgeCount) || 0;
  const speciesId = battleCount >= judgeCount ? '01' : '02';
  return `${attributeLower}_${speciesId}_n`;
}

/**
 * 孵化時の初期モンスターIDを決定する（Proof of Play）。内部URI専用・同期。
 * 実写真の場合は determineInitialMonsterAsync を使うこと。
 */
export function determineInitialMonster(
  photoUri: string,
  userStats: UserPlayStats,
  isDemoMode?: boolean
): string {
  const attribute = determineAttributeFromPhoto(photoUri);
  return getInitialMonsterIdFromAttribute(attribute, userStats, isDemoMode);
}

/**
 * 孵化時の初期モンスターIDを決定する（非同期）。写真の色解析で属性を判定してからIDを返す。
 */
export async function determineInitialMonsterAsync(
  photoUri: string,
  userStats: UserPlayStats,
  isDemoMode?: boolean
): Promise<string> {
  const attribute = await determineAttributeFromPhotoAsync(photoUri);
  return getInitialMonsterIdFromAttribute(attribute, userStats, isDemoMode);
}

// =============================================================================
// 5. 進化ロジック（種族固定・写真起爆＝属性一致時のみ成功）
// =============================================================================

/**
 * 進化を試行する。写真はトリガーとして1枚指定されていればよく、属性一致は問わない。
 * - 成功: 現在の属性・種族のまま次の段階のIDを返す（例: fire_01_n → fire_01_r）
 * - 失敗: 不正なIDまたは既にURの場合のみ
 */
export function attemptEvolution(
  currentMonsterId: string,
  _triggerPhotoUri: string
): EvolutionAttemptResult {
  const parsed = parseEvolutionMonsterId(currentMonsterId);
  if (!parsed) {
    return { success: false, message: 'Invalid monster ID.' };
  }
  const stageIndex = EVOLUTION_STAGE_ORDER.indexOf(parsed.stage);
  if (stageIndex < 0 || stageIndex >= EVOLUTION_STAGE_ORDER.length - 1) {
    return { success: false, message: 'Already at max evolution.' };
  }
  const nextStage = EVOLUTION_STAGE_ORDER[stageIndex + 1];
  const nextMonsterId = `${parsed.attribute}_${parsed.speciesId}_${nextStage}`;
  return {
    success: true,
    nextMonsterId,
    message: 'Evolution successful.',
  };
}

// =============================================================================
// 6. 後方互換（既存 getInitialMonsterIdFromPhoto / calculateNextEvolution / getStageFromMonsterId）
// =============================================================================

const STAGE_ORDER_LEGACY: MonsterStage[] = ['EGG', 'N', 'R', 'SR', 'UR'];

/** 旧形式の段階を取得（n_fire_01 → N, fire_01_n → N） */
export function getStageFromMonsterId(monsterId: string): MonsterStage {
  const id = (monsterId ?? '').trim().toLowerCase();
  if (!id) return 'EGG';
  if (id.startsWith('egg') || id === 'egg') return 'EGG';
  const parsed = parseEvolutionMonsterId(monsterId);
  if (parsed) {
    const map: Record<EvolutionStage, MonsterStage> = { n: 'N', r: 'R', sr: 'SR', ur: 'UR' };
    return map[parsed.stage] ?? 'EGG';
  }
  if (id.startsWith('n_')) return 'N';
  if (id.startsWith('r_')) return 'R';
  if (id.startsWith('sr_')) return 'SR';
  if (id.startsWith('ur_')) return 'UR';
  return 'EGG';
}

/**
 * 旧API: 写真から初期モンスターID（新形式）を返す。
 * userStats を渡せない場合はデフォルトで種族 01。呼び出し元で determineInitialMonster に差し替え推奨。
 */
export function getInitialMonsterIdFromPhoto(photoUri: string, userStats?: UserPlayStats): string {
  const stats: UserPlayStats = userStats ?? { battleCount: 0, judgeCount: 0 };
  return determineInitialMonster(photoUri, stats);
}

/**
 * 旧API: 現在IDと写真属性から次のモンスターIDを返す（属性一致は呼び出し元で担保する想定）。
 * 新ロジックでは attemptEvolution を使い、成功時のみ nextMonsterId を保存すること。
 */
export function calculateNextEvolution(
  currentMonsterId: string,
  photoAttribute: MonsterAttribute
): string {
  const parsed = parseEvolutionMonsterId(currentMonsterId);
  if (!parsed) return currentMonsterId;
  const currentAttrUpper = parsed.attribute.toUpperCase();
  if (currentAttrUpper !== photoAttribute.toUpperCase()) return currentMonsterId;
  const stageIndex = EVOLUTION_STAGE_ORDER.indexOf(parsed.stage);
  if (stageIndex < 0 || stageIndex >= EVOLUTION_STAGE_ORDER.length - 1) return currentMonsterId;
  const nextStage = EVOLUTION_STAGE_ORDER[stageIndex + 1];
  return `${parsed.attribute}_${parsed.speciesId}_${nextStage}`;
}

/** 旧 EVOLUTION_TREE（参照用・新ロジックでは使用しない） */
export const EVOLUTION_TREE: Record<MonsterAttribute, Record<MonsterStage, string>> = {
  FIRE: { EGG: 'egg_fire', N: 'n_fire_01', R: 'r_fire_01', SR: 'sr_fire_01', UR: 'ur_fire_01' },
  WATER: { EGG: 'egg_water', N: 'n_water_01', R: 'r_water_01', SR: 'sr_water_01', UR: 'ur_water_01' },
  EARTH: { EGG: 'egg_earth', N: 'n_dark_01', R: 'r_fire_01', SR: 'sr_thunder_01', UR: 'ur_fire_01' },
  LIGHT: { EGG: 'egg_light', N: 'n_fire_01', R: 'r_fire_01', SR: 'sr_fire_01', UR: 'ur_fire_01' },
  DARK: { EGG: 'egg_dark', N: 'n_dark_01', R: 'r_fire_01', SR: 'sr_dark_01', UR: 'ur_fire_01' },
  MYSTERY: { EGG: 'egg_mystery', N: 'n_dark_01', R: 'r_water_01', SR: 'sr_dark_01', UR: 'ur_water_01' },
};
