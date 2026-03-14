/**
 * モンスター画像アセット管理（REGISTRY ベース）
 * 画像は src/utils/monsterRegistry.ts（自動生成）の REGISTRY から取得。
 * monsterId は新形式（fire_01_n）またはレジストリ形式（n_fire_01）のどちらでも可。
 * 見つからない場合は PLACEHOLDER（ミステリー卵）を返し、クラッシュを防ぐ。
 */
import type { ImageSourcePropType } from 'react-native';
import { REGISTRY } from '@/src/utils/monsterRegistry';
import { parseEvolutionMonsterId } from '@/src/utils/evolutionLogic';
import { getPlaceholderSource } from '@/src/utils/imageFallback';

export type MonsterStage = 'EGG' | 'BABY' | 'HATCHED' | 'ADULT';
export type MonsterRarity = 'COMMON' | 'RARE' | 'LEGENDARY';
export type MonsterTypeKey = 'FIRE' | 'WATER' | 'THUNDER' | 'LIGHT' | 'NATURE' | 'SHADOW' | 'FOREST' | 'EGG';

/** 召喚画面用卵（egg1）・図鑑リスト用卵（egg2） */
const EGG_SUMMON = require('@/assets/images/monsters/monsters_final/egg1.png');
const EGG_LIST = require('@/assets/images/monsters/monsters_final/egg2.png');
/** 卵画像は assets から直接参照（REGISTRY には含まれない）。ランク別は従来互換で LIST を返す */
const EGG_ASSETS = {
  ur: EGG_LIST,
  sr: EGG_LIST,
  r: EGG_LIST,
  n: EGG_LIST,
} as const;

const DEFAULT_EGG_URI = 'https://images.unsplash.com/photo-1484069555208-8f8bd8a83494?w=800&q=80';

/**
 * モンスターID（新形式 or レジストリ形式）から REGISTRY のキー（新形式）に正規化する。
 */
function toRegistryKey(monsterId: string): string {
  const s = (monsterId ?? '').trim().toLowerCase();
  if (!s) return '';
  const parts = s.split('_');
  if (parts.length >= 3) {
    const first = parts[0];
    if (first === 'n' || first === 'r' || first === 'sr' || first === 'ur') {
      return `${parts[1]}_${parts[2]}_${first}`;
    }
  }
  return s;
}

/**
 * monsterId（例: 'fire_01_n' または 'n_fire_01'）で REGISTRY から画像を取得する。
 * 存在しない場合は PLACEHOLDER（ミステリー卵）を確定で返す。
 */
export function getMonsterImageByMonsterId(monsterId: string): ImageSourcePropType {
  const key = toRegistryKey(monsterId);
  if (!key) return getPlaceholderSource();
  const asset = REGISTRY[key];
  if (asset != null && typeof asset === 'number') return asset as ImageSourcePropType;
  return getPlaceholderSource();
}

/**
 * モンスターキー（DB の monster_key: n_fire_01 等）とステージから画像を取得する。
 * baby → n 段階の画像。adult → monster_key の段階（r/sr/ur）に応じた画像を1つだけ返す（n→r→sr→ur で正しく切り替わる）。
 */
export function getMonsterImageFromKey(
  monsterKey: string,
  stage: 'baby' | 'adult'
): ImageSourcePropType {
  const evolutionId = toRegistryKey(monsterKey);
  if (!evolutionId) return getPlaceholderSource();

  const parsed = parseEvolutionMonsterId(evolutionId);
  if (!parsed) return getMonsterImageByMonsterId(evolutionId);

  if (stage === 'baby') {
    const babyKey = `${parsed.attribute}_${parsed.speciesId}_n`;
    const asset = REGISTRY[babyKey];
    if (asset != null && typeof asset === 'number') return asset as ImageSourcePropType;
    return getPlaceholderSource();
  }

  // adult: 現在の段階（r/sr/ur）の画像をそのまま返す（ur を優先して返さない）
  const stageKey = parsed.stage === 'r' || parsed.stage === 'sr' || parsed.stage === 'ur' ? parsed.stage : 'r';
  const adultKey = `${parsed.attribute}_${parsed.speciesId}_${stageKey}`;
  const asset = REGISTRY[adultKey];
  if (asset != null && typeof asset === 'number') return asset as ImageSourcePropType;
  // フォールバック: 従来どおり r→sr→ur の順で最初に存在するものを返す
  for (const s of ['r', 'sr', 'ur']) {
    const fallbackKey = `${parsed.attribute}_${parsed.speciesId}_${s}`;
    const fallbackAsset = REGISTRY[fallbackKey];
    if (fallbackAsset != null && typeof fallbackAsset === 'number') return fallbackAsset as ImageSourcePropType;
  }
  return getMonsterImageByMonsterId(evolutionId);
}

/**
 * 属性・段階・レアリティに基づいて表示用画像ソースを返す（卵・レガシー用）。
 * 卵は EGG_ASSETS、BABY/ADULT は REGISTRY に fallback キーが無い場合はプレースホルダー。
 */
export function getMonsterImage(options: {
  stage: MonsterStage;
  type?: string | null;
  rarity?: MonsterRarity | string | null;
}): ImageSourcePropType {
  const { stage, type, rarity } = options;

  if (stage === 'EGG') {
    const r = (rarity ?? 'COMMON').toString().toLowerCase();
    const key = r === 'legendary' ? 'ur' : r === 'rare' ? 'r' : 'n';
    const egg = (EGG_ASSETS as Record<string, number>)[key];
    if (egg != null) return egg as ImageSourcePropType;
    return EGG_ASSETS.n as unknown as ImageSourcePropType;
  }

  if (stage === 'BABY' || stage === 'HATCHED' || stage === 'ADULT') {
    return getPlaceholderSource();
  }

  return getPlaceholderSource();
}

export function getDefaultEggUri(): string {
  return DEFAULT_EGG_URI;
}

/**
 * 卵のランクから画像を取得する（図鑑リスト用＝egg2）。
 */
export function getEggImageFromRank(rank: string): ImageSourcePropType {
  const r = (rank ?? 'n').toLowerCase();
  const egg = (EGG_ASSETS as Record<string, number>)[r];
  if (egg != null) return egg as ImageSourcePropType;
  return getPlaceholderSource();
}

/** 召喚画面のアイコン用（egg1） */
export function getEggImageForSummon(): ImageSourcePropType {
  return EGG_SUMMON as ImageSourcePropType;
}

/** 図鑑リスト用（egg2）。ゲットした卵を一覧で見るときに使用 */
export function getEggImageForList(): ImageSourcePropType {
  return EGG_LIST as ImageSourcePropType;
}
