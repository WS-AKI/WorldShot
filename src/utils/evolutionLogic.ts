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
// 3. 写真から属性を判定（既存モック・決定論）
// =============================================================================

export function determineAttributeFromPhoto(photoUri: string): MonsterAttribute {
  const uri = (photoUri ?? '').trim();
  if (uri.startsWith(INTERNAL_ATTRIBUTE_PREFIX)) {
    const attr = uri.slice(INTERNAL_ATTRIBUTE_PREFIX.length).trim().toUpperCase();
    if (attr === 'THUNDER') return 'EARTH';
    if (MONSTER_ATTRIBUTES.includes(attr as MonsterAttribute)) return attr as MonsterAttribute;
  }
  let hash = 0;
  for (let i = 0; i < uri.length; i += 1) {
    hash = ((hash << 5) - hash + uri.charCodeAt(i)) | 0;
  }
  const index = Math.abs(hash) % MONSTER_ATTRIBUTES.length;
  return MONSTER_ATTRIBUTES[index];
}

// =============================================================================
// 4. 孵化ロジック（属性＝写真、種族＝プレイスタイル）
// =============================================================================

/**
 * 孵化時の初期モンスターIDを決定する（Proof of Play）。
 * - 属性: photoUri から決定論的に判定
 * - 種族: userStats の比較で battleCount 多ければ 01、judgeCount 多ければ 02（同点は 01）
 * 戻り値は新形式（例: fire_01_n）。DB保存時は toRegistryMonsterId で変換すること。
 */
export function determineInitialMonster(
  photoUri: string,
  userStats: UserPlayStats
): string {
  const attribute = determineAttributeFromPhoto(photoUri);
  const attributeLower = attribute.toLowerCase();
  const battleCount = Number(userStats?.battleCount) || 0;
  const judgeCount = Number(userStats?.judgeCount) || 0;
  const speciesId = battleCount >= judgeCount ? '01' : '02';
  return `${attributeLower}_${speciesId}_n`;
}

// =============================================================================
// 5. 進化ロジック（種族固定・写真起爆＝属性一致時のみ成功）
// =============================================================================

/**
 * 進化を試行する。写真の属性が現在モンスターの属性と一致した場合のみ成功。
 * - 成功: 同じ種族で次の段階のIDを返す（例: fire_01_n → fire_01_r）
 * - 失敗: 必要な属性を伝えるメッセージを返す
 */
export function attemptEvolution(
  currentMonsterId: string,
  triggerPhotoUri: string
): EvolutionAttemptResult {
  const parsed = parseEvolutionMonsterId(currentMonsterId);
  if (!parsed) {
    return { success: false, message: 'Invalid monster ID.' };
  }
  const photoAttribute = determineAttributeFromPhoto(triggerPhotoUri);
  const currentAttributeUpper = parsed.attribute.toUpperCase();
  const photoAttributeUpper = photoAttribute.toUpperCase();
  if (currentAttributeUpper !== photoAttributeUpper) {
    return {
      success: false,
      message: `Requires ${photoAttribute} energy to evolve!`,
    };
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
