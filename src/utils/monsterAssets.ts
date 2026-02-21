/**
 * モンスター画像アセット管理
 * 画像は assets/images/monsters/ に配置（例: egg_ur.webp, sr_dark_01_baby.webp）。
 * 属性・段階・レアリティに応じて適切なローカル画像を返す。
 * 画像が見つからない場合はクラッシュしないようデフォルトを返す。
 */
import type { ImageSourcePropType } from 'react-native';
import { MONSTER_ASSETS } from '@/assets/monsterAssets';

export type MonsterStage = 'EGG' | 'BABY' | 'HATCHED' | 'ADULT';
export type MonsterRarity = 'COMMON' | 'RARE' | 'LEGENDARY';
export type MonsterTypeKey = 'FIRE' | 'WATER' | 'THUNDER' | 'LIGHT' | 'NATURE' | 'SHADOW' | 'FOREST' | 'EGG';

/** getMonsterImage() 用の従来型アセット（EGG/BABY/ADULT を属性別に参照） */
const LEGACY_MONSTER_ASSETS = {
  // EGG は新しいレアリティ別卵を流用する（古い egg_common/rare/legendary.png は使わない）
  EGG: {
    COMMON: MONSTER_ASSETS.eggs.n,
    RARE: MONSTER_ASSETS.eggs.r,
    LEGENDARY: MONSTER_ASSETS.eggs.ur,
  },
  BABY: {
    // 旧 baby_* 画像は assets/images/monsters/没/ 以下に退避したため、
    // 実在する ID ベース画像を「汎用BABY」として流用する。
    FIRE: MONSTER_ASSETS.monsters.ur_fire_01_baby,
    WATER: MONSTER_ASSETS.monsters.r_water_01_baby,
    // LIGHT/THUNDER はそれぞれ FIRE/THUNDER 系の BABY を代理で使用
    LIGHT: MONSTER_ASSETS.monsters.ur_fire_01_baby,
    THUNDER: MONSTER_ASSETS.monsters.sr_thunder_01_baby,
  },
  ADULT: {
    // 旧 adult_* 画像も没フォルダにあるため、現存する成体画像を代理で使う
    // FIRE は「デフォルト成体」として UR のドラゴンを使う
    FIRE: MONSTER_ASSETS.monsters.ur_fire_01_adult,
    WATER: MONSTER_ASSETS.monsters.r_water_01_adult,
    LIGHT: MONSTER_ASSETS.monsters.ur_fire_01_adult,
    THUNDER: MONSTER_ASSETS.monsters.sr_thunder_01_adult,
  },
};

/** 属性 -> BABY/ADULT のキー（NATURE/SHADOW/FOREST は仮マッピング） */
const TYPE_TO_KEY: Record<string, keyof typeof LEGACY_MONSTER_ASSETS.BABY> = {
  FIRE: 'FIRE',
  WATER: 'WATER',
  THUNDER: 'THUNDER',
  LIGHT: 'LIGHT',
  NATURE: 'FIRE',
  SHADOW: 'WATER',
  FOREST: 'FIRE',
  EGG: 'FIRE',
};

/** デフォルト卵画像（フォールバック用・リモート）。require が失敗した場合用 */
const DEFAULT_EGG_URI = 'https://images.unsplash.com/photo-1484069555208-8f8bd8a83494?w=800&q=80';

/**
 * 属性・段階・レアリティに基づいて表示用画像ソースを返す。
 * 未定義の属性や読み込み失敗時はデフォルト画像を返し、クラッシュを防ぐ。
 */
export function getMonsterImage(options: {
  stage: MonsterStage;
  type?: string | null;
  rarity?: MonsterRarity | string | null;
}): ImageSourcePropType {
  const { stage, type, rarity } = options;

  try {
    if (stage === 'EGG') {
      const r = (rarity ?? 'COMMON').toString().toUpperCase();
      return r === 'LEGENDARY' ? LEGACY_MONSTER_ASSETS.EGG.LEGENDARY : r === 'RARE' ? LEGACY_MONSTER_ASSETS.EGG.RARE : LEGACY_MONSTER_ASSETS.EGG.COMMON;
    }

    if (stage === 'BABY' || stage === 'HATCHED') {
      const key = TYPE_TO_KEY[type?.toUpperCase() ?? ''] ?? 'FIRE';
      const babyAsset = LEGACY_MONSTER_ASSETS.BABY[key] ?? LEGACY_MONSTER_ASSETS.BABY.FIRE;
      return key === 'LIGHT' ? (babyAsset ?? LEGACY_MONSTER_ASSETS.BABY.THUNDER) : babyAsset;
    }

    if (stage === 'ADULT') {
      const key = TYPE_TO_KEY[type?.toUpperCase() ?? ''] ?? 'FIRE';
      const adultAsset = LEGACY_MONSTER_ASSETS.ADULT[key] ?? LEGACY_MONSTER_ASSETS.ADULT.FIRE;
      return key === 'LIGHT' ? (adultAsset ?? LEGACY_MONSTER_ASSETS.ADULT.THUNDER) : adultAsset;
    }
  } catch {
    // fallback to default
  }

  return { uri: DEFAULT_EGG_URI };
}

/**
 * 同じ画像を Image の source に渡すための URI 形式が必要な場合のフォールバック用。
 */
export function getDefaultEggUri(): string {
  return DEFAULT_EGG_URI;
}

/**
 * モンスターキーとステージから画像を取得する（新しいロジック）
 * 
 * @param monsterKey モンスターキー（例: 'ur_fire_01'）
 * @param stage ステージ（'baby' | 'adult'）
 * @returns 画像ソース、見つからない場合はデフォルト画像
 */
export function getMonsterImageFromKey(
  monsterKey: string,
  stage: 'baby' | 'adult'
): ImageSourcePropType {
  const assetsMap = MONSTER_ASSETS.monsters as Record<string, ImageSourcePropType>;
  const normalizedKey = (monsterKey ?? '').trim().toLowerCase();
  const targetStage: 'baby' | 'adult' = stage === 'adult' ? 'adult' : 'baby';
  const oppositeStage: 'baby' | 'adult' = targetStage === 'adult' ? 'baby' : 'adult';
  if (!normalizedKey) return { uri: DEFAULT_EGG_URI };

  // 1) 完全一致（例: sr_dark_01_adult）
  const exact = assetsMap[`${normalizedKey}_${targetStage}`];
  if (exact) return exact;

  // 2) 卵由来の表示（BABY/HATCHED）は ADULT 画像に絶対フォールバックしない。
  //    先に同 rank+element の別IDの BABY を探し、なければ legacy の BABY に落とす。
  if (targetStage === 'baby') {
    const parts = normalizedKey.split('_');
    const rank = parts[0] ?? '';
    const element = parts[1] ?? '';
    const sameFamilyPrefix = rank && element ? `${rank}_${element}_` : '';
    if (sameFamilyPrefix) {
      const familyBaby = Object.keys(assetsMap).find(
        (k) => k.startsWith(sameFamilyPrefix) && k.endsWith('_baby')
      );
      if (familyBaby) return assetsMap[familyBaby];
    }

    const elementToLegacy: Record<string, keyof typeof LEGACY_MONSTER_ASSETS.BABY> = {
      fire: 'FIRE',
      water: 'WATER',
      thunder: 'THUNDER',
      dark: 'WATER',
      light: 'LIGHT',
      shadow: 'WATER',
      forest: 'FIRE',
    };
    const legacyKey = elementToLegacy[element] ?? 'FIRE';
    return LEGACY_MONSTER_ASSETS.BABY[legacyKey] ?? LEGACY_MONSTER_ASSETS.BABY.FIRE;
  }

  // 3) ADULT 表示時のみ、同じ個体の BABY を代替として許可する。
  const oppositeExact = assetsMap[`${normalizedKey}_${oppositeStage}`];
  if (oppositeExact) return oppositeExact;

  // 4) 同 rank+element の別IDを探索（例: sr_thunder_02_*）
  const parts = normalizedKey.split('_');
  const rank = parts[0] ?? '';
  const element = parts[1] ?? '';
  const sameFamilyPrefix = rank && element ? `${rank}_${element}_` : '';
  if (sameFamilyPrefix) {
    const familyTarget = Object.keys(assetsMap).find(
      (k) => k.startsWith(sameFamilyPrefix) && k.endsWith(`_${targetStage}`)
    );
    if (familyTarget) return assetsMap[familyTarget];

    const familyOpposite = Object.keys(assetsMap).find(
      (k) => k.startsWith(sameFamilyPrefix) && k.endsWith(`_${oppositeStage}`)
    );
    if (familyOpposite) return assetsMap[familyOpposite];
  }

  // 5) 属性ベースの従来フォールバック（最低限、卵に落とさない）
  const elementToLegacy: Record<string, keyof typeof LEGACY_MONSTER_ASSETS.BABY> = {
    fire: 'FIRE',
    water: 'WATER',
    thunder: 'THUNDER',
    dark: 'WATER',
    light: 'LIGHT',
    shadow: 'WATER',
    forest: 'FIRE',
  };
  const legacyKey = elementToLegacy[element] ?? 'FIRE';
  return LEGACY_MONSTER_ASSETS.ADULT[legacyKey] ?? LEGACY_MONSTER_ASSETS.ADULT.FIRE;
}

/**
 * 卵のランクから画像を取得する
 * 
 * @param rank ランク（'ur' | 'sr' | 'r' | 'n'）
 * @returns 画像ソース、見つからない場合はミステリー卵
 */
export function getEggImageFromRank(rank: string): ImageSourcePropType {
  const eggAsset = (MONSTER_ASSETS.eggs as Record<string, any>)[rank.toLowerCase()];
  if (eggAsset) {
    return eggAsset as ImageSourcePropType;
  }
  return MONSTER_ASSETS.mystery as ImageSourcePropType;
}
