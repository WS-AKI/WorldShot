/**
 * 圧縮済み進化動画の管理辞書（assets/videos/effects/compressed/ の全13本を網羅）
 * EvolutionCutscene から rarity + attribute / monsterId で参照する。
 */

export const EvolutionVideoMap = {
  sr: {
    fire: require('@/assets/videos/effects/compressed/fire_sr.mp4'),
    water: require('@/assets/videos/effects/compressed/water_sr.mp4'),
    earth: require('@/assets/videos/effects/compressed/earth_sr.mp4'),
    light: require('@/assets/videos/effects/compressed/light_sr.mp4'),
    dark: require('@/assets/videos/effects/compressed/dark_sr.mp4'),
  },
  ur: {
    fire_01: require('@/assets/videos/effects/compressed/fire_02_ur.mp4'), // 仮置き（fire_01_ur が無いため）
    fire_02: require('@/assets/videos/effects/compressed/fire_02_ur.mp4'),
    water_01: require('@/assets/videos/effects/compressed/water_02_ur.mp4'), // 仮置き
    water_02: require('@/assets/videos/effects/compressed/water_02_ur.mp4'),
    earth_01: require('@/assets/videos/effects/compressed/earth_02_ur.mp4'), // 仮置き
    earth_02: require('@/assets/videos/effects/compressed/earth_02_ur.mp4'),
    light_01: require('@/assets/videos/effects/compressed/light_02_ur.mp4'), // 仮置き
    light_02: require('@/assets/videos/effects/compressed/light_02_ur.mp4'),
    dark_01: require('@/assets/videos/effects/compressed/dark_01_ur.mp4'),
  },
} as const;

/** 進化以外で使用する圧縮動画（hatch / summon 等） */
export const CompressedEffectVideos = {
  hatch: require('@/assets/videos/effects/compressed/hatch-ur-all-energy-refresh-lite540.mp4'),
  summon: require('@/assets/videos/effects/compressed/summon-ur-massive-lightning-refresh-lite720.mp4'),
  misc: require('@/assets/videos/effects/compressed/download (9).mp4'),
} as const;

export type EvolutionVideoRarity = keyof typeof EvolutionVideoMap;
export type EvolutionVideoAttribute = keyof typeof EvolutionVideoMap.sr;
export type EvolutionVideoMonsterId = keyof typeof EvolutionVideoMap.ur;
