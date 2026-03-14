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

// 進化演出の動画（削除済みの .mov の代わりに compressed/*.mp4 を使用）
const EVO_FIRE = require('@/assets/videos/effects/compressed/fire_02_ur.mp4');
const EVO_DARK = require('@/assets/videos/effects/compressed/dark_01_ur.mp4');
const EVO_WATER = require('@/assets/videos/effects/compressed/water_02_ur.mp4');
export const EVOLUTION_VIDEOS = {
  ur_fire: EVO_FIRE,
  sr_dark: EVO_DARK,
  sr_water: EVO_WATER,
  default: EVO_FIRE,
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

// 削除済みの baby/adult 画像の代わりに monsters_final/*.webp を静的 require
const fire_01_n = require('@/assets/images/monsters/monsters_final/fire_01_n.webp');
const fire_01_r = require('@/assets/images/monsters/monsters_final/fire_01_r.webp');
const fire_01_ur = require('@/assets/images/monsters/monsters_final/fire_01_ur.webp');
const fire_02_sr = require('@/assets/images/monsters/monsters_final/fire_02_sr.webp');
const fire_02_ur = require('@/assets/images/monsters/monsters_final/fire_02_ur.webp');
const water_01_n = require('@/assets/images/monsters/monsters_final/water_01_n.webp');
const water_01_r = require('@/assets/images/monsters/monsters_final/water_01_r.webp');
const water_01_sr = require('@/assets/images/monsters/monsters_final/water_01_sr.webp');
const water_01_ur = require('@/assets/images/monsters/monsters_final/water_01_ur.webp');
const dark_01_n = require('@/assets/images/monsters/monsters_final/dark_01_n.webp');
const dark_01_r = require('@/assets/images/monsters/monsters_final/dark_01_r.webp');
const dark_01_sr = require('@/assets/images/monsters/monsters_final/dark_01_sr.webp');

export const MONSTER_REGISTRY: MonsterRegistryEntry[] = [
  { id: 'ur_fire_01', name: 'Primal Rex', rank: 'ur', element: 'fire', weight: 100, evolutionVideo: 'ur_fire', images: { baby: fire_01_n, adult: fire_01_ur } },
  { id: 'ur_fire_02', name: 'Inferno Dragon', rank: 'ur', element: 'fire', weight: 50, evolutionVideo: 'ur_fire', images: { baby: fire_01_n, adult: fire_02_ur } },
  { id: 'ur_water_01', name: 'Deep Kraken', rank: 'ur', element: 'water', weight: 100, evolutionVideo: 'default', images: { baby: water_01_n, adult: water_01_ur } },
  { id: 'sr_thunder_01', name: 'Thunder Griffin', rank: 'sr', element: 'thunder', weight: 100, evolutionVideo: 'default', images: { baby: dark_01_n, adult: dark_01_sr } },
  { id: 'sr_thunder_02', name: 'Volt Chimaera', rank: 'sr', element: 'thunder', weight: 70, evolutionVideo: 'default', images: { baby: dark_01_n, adult: dark_01_sr } },
  { id: 'sr_dark_01', name: 'Anubis Lord', rank: 'sr', element: 'dark', weight: 100, evolutionVideo: 'sr_dark', images: { baby: dark_01_n, adult: dark_01_sr } },
  { id: 'sr_fire_01', name: 'Flame Wyvern', rank: 'sr', element: 'fire', weight: 100, evolutionVideo: 'default', images: { baby: fire_01_n, adult: fire_02_sr } },
  { id: 'sr_water_01', name: 'Tidal Leviathan', rank: 'sr', element: 'water', weight: 100, evolutionVideo: 'sr_water', images: { baby: water_01_n, adult: water_01_sr } },
  { id: 'r_fire_01', name: 'Fire Salamander', rank: 'r', element: 'fire', weight: 100, evolutionVideo: 'default', images: { baby: fire_01_n, adult: fire_01_r } },
  { id: 'r_water_01', name: 'Aqua Serpent', rank: 'r', element: 'water', weight: 100, evolutionVideo: 'default', images: { baby: water_01_n, adult: water_01_r } },
  { id: 'n_dark_01', name: 'Shadow Pup', rank: 'n', element: 'dark', weight: 100, evolutionVideo: 'default', images: { baby: dark_01_n, adult: dark_01_r } },
];

/** モンスターIDから進化動画キーを取得（gacha 用） */
export function getEvolutionVideoKeyForMonsterId(monsterId: string | null): EvolutionVideoKey {
  if (!monsterId) return 'default';
  const key = monsterId.trim().toLowerCase();
  const entry = MONSTER_REGISTRY.find((m) => m.id === key);
  return entry?.evolutionVideo ?? 'default';
}
