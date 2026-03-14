/**
 * 圧縮済み進化動画の管理辞書（assets/videos/effects/compressed/ の実在ファイルに合わせて管理）
 * r→sr: 属性別。sr→ur: 属性＋固有番号が一致する動画のみ個別、それ以外は UR フォールバックを一律再生。
 */

export const EvolutionVideoMap = {
  sr: {
    fire: require('@/assets/videos/effects/compressed/fire_sr.mp4'),
    water: require('@/assets/videos/effects/compressed/water_sr.mp4'),
    earth: require('@/assets/videos/effects/compressed/earth_sr.mp4'),
    light: require('@/assets/videos/effects/compressed/light_sr.mp4'),
    dark: require('@/assets/videos/effects/compressed/dark_sr.mp4'),
  },
  /** sr→ur: 実在する動画のみ。属性＋種族IDが一致する場合だけこのマップを参照 */
  ur: {
    dark_01: require('@/assets/videos/effects/compressed/dark_01_ur.mp4'),
    earth_02: require('@/assets/videos/effects/compressed/earth_02_ur.mp4'),
    fire_02: require('@/assets/videos/effects/compressed/fire_02_ur.mp4'),
    light_02: require('@/assets/videos/effects/compressed/light_02_ur.mp4'),
    water_02: require('@/assets/videos/effects/compressed/water_02_ur.mp4'),
  },
} as const;

/** 進化以外で使用する圧縮動画（hatch / summon 等） */
export const CompressedEffectVideos = {
  hatch: require('@/assets/videos/effects/compressed/hatch-ur-all-energy-refresh-lite540.mp4'),
  summon: require('@/assets/videos/effects/compressed/summon-ur-massive-lightning-refresh-lite720.mp4'),
  misc: require('@/assets/videos/effects/compressed/download (9).mp4'),
} as const;

/** sr→ur で属性・種族IDに一致する動画がない場合に一律で流す UR 用フォールバック動画。差し替え時は ur_fallback.mp4 を配置してこの参照を変更可能。 */
export const UR_FALLBACK_VIDEO = CompressedEffectVideos.misc;

export type EvolutionVideoRarity = keyof typeof EvolutionVideoMap;
export type EvolutionVideoAttribute = keyof typeof EvolutionVideoMap.sr;
export type EvolutionVideoMonsterId = keyof typeof EvolutionVideoMap.ur;

/** 進化元の属性を SR 動画キーにマッピング（thunder は仮で earth、後で差し替え可能） */
export function getSrVideoAttribute(attribute: string): EvolutionVideoAttribute {
  const a = (attribute ?? '').toLowerCase();
  if (a === 'thunder') return 'earth';
  if (a in EvolutionVideoMap.sr) return a as EvolutionVideoAttribute;
  return 'fire';
}

/** 進化先 UR のキーを取得。マップに存在する組み合わせのみキーを返し、それ以外は null（フォールバック用）。 */
export function getUrVideoMonsterId(
  attribute: string,
  speciesId: string
): EvolutionVideoMonsterId | null {
  const a = (attribute ?? '').toLowerCase();
  const attr = a === 'thunder' ? 'earth' : a;
  const key = `${attr}_${speciesId}` as EvolutionVideoMonsterId;
  if (key in EvolutionVideoMap.ur) return key;
  return null;
}

/** sr→ur 進化時に再生する動画ソースを返す。属性＋種族IDが一致する動画があればその動画、なければ UR フォールバック動画。 */
export function getUrEvolutionVideoSource(attribute: string, speciesId: string): number {
  const key = getUrVideoMonsterId(attribute, speciesId);
  if (key != null) return EvolutionVideoMap.ur[key];
  return UR_FALLBACK_VIDEO;
}
