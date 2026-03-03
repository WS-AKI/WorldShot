/**
 * モンスター一元管理 Registry（ここだけ編集すればOK）
 *
 * 【自分で画像を変えたいとき】
 * ・既存モンスターの絵だけ差し替え → フォルダ「assets/images/monsters/」の
 *   同じファイル名で画像を上書きするだけ。このファイルは触らなくて大丈夫です。
 *
 * 【新規モンスターを1体追加するとき】
 * 1. 画像2枚を assets/images/monsters/ に置く
 *    ファイル名: {id}_baby.webp と {id}_adult.webp（例: n_fire_01_baby.webp）
 * 2. 下の「MONSTER_REGISTRY」に、既存のブロックをコピーして1つ追加
 * 3. id / name / rank / element / weight / evolutionVideo / images のパスだけ書き換える
 *
 * 動画エフェクトを追加するときは、上の EVOLUTION_VIDEOS に1行追加し、
 * 使いたいモンスターの evolutionVideo をそのキーにすればOK。
 */

// 進化演出の動画（キー → 動画ファイル）。新しい動画を足すときはここに1行追加
export const EVOLUTION_VIDEOS = {
  ur_fire: require('@/assets/videos/effects/evolution-ur-fire-ground-cracks-lite.mov'),
  sr_dark: require('@/assets/videos/effects/evolution-sr-dark-singularity-lite.mov'),
  sr_water: require('@/assets/videos/effects/evolution-sr-water-spiraling-refresh-lite540.mp4'),
  default: require('@/assets/videos/effects/evolution-ur-fire-ground-cracks-lite.mov'),
} as const;

export type EvolutionVideoKey = keyof typeof EVOLUTION_VIDEOS;

export type MonsterRank = 'ur' | 'sr' | 'r' | 'n';
export type MonsterElement = 'fire' | 'water' | 'thunder' | 'dark' | 'light' | 'forest' | 'shadow';

/** 1体分の定義。追加時はこのブロックをコピペして値だけ書き換える */
export type MonsterRegistryEntry = {
  id: string;
  name: string;
  rank: MonsterRank;
  element: MonsterElement;
  weight: number;
  evolutionVideo: EvolutionVideoKey;
  images: {
    baby: number; // require() の戻り値
    adult: number;
  };
};

// モンスター一覧（追加時はブロックをコピペ → id/name/rank/element/weight/evolutionVideo/images を書き換え）
export const MONSTER_REGISTRY: MonsterRegistryEntry[] = [
  {
    id: 'ur_fire_01',
    name: 'Primal Rex',
    rank: 'ur',
    element: 'fire',
    weight: 100,
    evolutionVideo: 'ur_fire',
    images: {
      baby: require('@/assets/images/monsters/ur_fire_01_baby.webp'),
      adult: require('@/assets/images/monsters/ur_fire_01_adult.webp'),
    },
  },
  {
    id: 'ur_fire_02',
    name: 'Inferno Dragon',
    rank: 'ur',
    element: 'fire',
    weight: 50,
    evolutionVideo: 'ur_fire',
    images: {
      baby: require('@/assets/images/monsters/ur_fire_01_baby.webp'), // 未用意なら既存を流用可
      adult: require('@/assets/images/monsters/ur_fire_02_adult.webp'),
    },
  },
  {
    id: 'ur_water_01',
    name: 'Deep Kraken',
    rank: 'ur',
    element: 'water',
    weight: 100,
    evolutionVideo: 'default',
    images: {
      baby: require('@/assets/images/monsters/sr_water_01_baby.webp'),
      adult: require('@/assets/images/monsters/ur_water_01_adult.webp'),
    },
  },
  {
    id: 'sr_thunder_01',
    name: 'Thunder Griffin',
    rank: 'sr',
    element: 'thunder',
    weight: 100,
    evolutionVideo: 'default',
    images: {
      baby: require('@/assets/images/monsters/sr_thunder_01_baby.webp'),
      adult: require('@/assets/images/monsters/sr_thunder_01_adult.webp'),
    },
  },
  {
    id: 'sr_thunder_02',
    name: 'Volt Chimaera',
    rank: 'sr',
    element: 'thunder',
    weight: 70,
    evolutionVideo: 'default',
    images: {
      baby: require('@/assets/images/monsters/sr_thunder_02_baby.webp'),
      adult: require('@/assets/images/monsters/sr_thunder_02_adult.webp'),
    },
  },
  {
    id: 'sr_dark_01',
    name: 'Anubis Lord',
    rank: 'sr',
    element: 'dark',
    weight: 100,
    evolutionVideo: 'sr_dark',
    images: {
      baby: require('@/assets/images/monsters/sr_dark_01_baby.webp'),
      adult: require('@/assets/images/monsters/sr_dark_01_adult.webp'),
    },
  },
  {
    id: 'sr_fire_01',
    name: 'Flame Wyvern',
    rank: 'sr',
    element: 'fire',
    weight: 100,
    evolutionVideo: 'default',
    images: {
      baby: require('@/assets/images/monsters/ur_fire_01_baby.webp'),
      adult: require('@/assets/images/monsters/sr_fire_01_adult.webp'),
    },
  },
  {
    id: 'sr_water_01',
    name: 'Tidal Leviathan',
    rank: 'sr',
    element: 'water',
    weight: 100,
    evolutionVideo: 'sr_water',
    images: {
      baby: require('@/assets/images/monsters/sr_water_01_baby.webp'),
      adult: require('@/assets/images/monsters/sr_water_01_adult.webp'),
    },
  },
  {
    id: 'r_fire_01',
    name: 'Fire Salamander',
    rank: 'r',
    element: 'fire',
    weight: 100,
    evolutionVideo: 'default',
    images: {
      baby: require('@/assets/images/monsters/r_fire_01_baby.webp'),
      adult: require('@/assets/images/monsters/r_fire_01_adult.webp'),
    },
  },
  {
    id: 'r_water_01',
    name: 'Aqua Serpent',
    rank: 'r',
    element: 'water',
    weight: 100,
    evolutionVideo: 'default',
    images: {
      baby: require('@/assets/images/monsters/r_water_01_baby.webp'),
      adult: require('@/assets/images/monsters/r_water_01_adult.webp'),
    },
  },
  {
    id: 'n_dark_01',
    name: 'Shadow Pup',
    rank: 'n',
    element: 'dark',
    weight: 100,
    evolutionVideo: 'default',
    images: {
      baby: require('@/assets/images/monsters/n_dark_01_baby.webp'),
      adult: require('@/assets/images/monsters/n_dark_01_adult.webp'),
    },
  },
];

/** モンスターIDから進化動画キーを取得（gacha 用） */
export function getEvolutionVideoKeyForMonsterId(monsterId: string | null): EvolutionVideoKey {
  if (!monsterId) return 'default';
  const key = monsterId.trim().toLowerCase();
  const entry = MONSTER_REGISTRY.find((m) => m.id === key);
  return entry?.evolutionVideo ?? 'default';
}
