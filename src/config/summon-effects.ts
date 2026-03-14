export type EggRank = 'ur' | 'sr' | 'r' | 'n';
export type SummonRarity = 'common' | 'rare' | 'legendary';
export type SummonSfxLayer = 'charge' | 'crack';

type SummonVideoConfig = {
  source: number;
  opacity: number;
};

// 存在する動画のみ参照（削除済みの summon-sr/r/n は ur で代替）
// 5秒で再生終了するよう timeout で制御（gacha で timeoutMs に渡す）
const SUMMON_VIDEO_UR = require('@/assets/videos/effects/compressed/summon-ur-massive-lightning-refresh-lite720.mp4');
export const SUMMON_UR_DURATION_MS = 5000;
const SUMMON_VIDEO_BY_RANK: Record<EggRank, SummonVideoConfig> = {
  ur: { source: SUMMON_VIDEO_UR, opacity: 0.94 },
  sr: { source: SUMMON_VIDEO_UR, opacity: 0.9 },
  r: { source: SUMMON_VIDEO_UR, opacity: 0.86 },
  n: { source: SUMMON_VIDEO_UR, opacity: 0.82 },
};

const SUMMON_VIDEO_FALLBACK_BY_RARITY: Record<SummonRarity, SummonVideoConfig> = {
  legendary: SUMMON_VIDEO_BY_RANK.ur,
  rare: SUMMON_VIDEO_BY_RANK.sr,
  common: SUMMON_VIDEO_BY_RANK.n,
};

// Hatch transition videos（4秒で再生終了。重い場合は 360p 等に圧縮してサクサク再生可能に）
const HATCH_UR = require('@/assets/videos/effects/compressed/hatch-ur-all-energy-refresh-lite540.mp4');
export const HATCH_UR_DURATION_MS = 4000;
const HATCH_TRANSITION_VIDEO_BY_RANK: Record<EggRank, number> = {
  ur: HATCH_UR,
  sr: HATCH_UR,
  r: HATCH_UR,
  n: HATCH_UR,
};

// 削除済みの summon-*-.mp3 の代わりに無音プレースホルダー（scripts/create-silent-mp3.js で生成）
const SILENT_MP3 = require('@/assets/sounds/effects/silent.mp3');
export const SUMMON_SOUND_BY_LAYER: Record<SummonSfxLayer, Record<EggRank, number>> = {
  charge: { ur: SILENT_MP3, sr: SILENT_MP3, r: SILENT_MP3, n: SILENT_MP3 },
  crack: { ur: SILENT_MP3, sr: SILENT_MP3, r: SILENT_MP3, n: SILENT_MP3 },
};

export function normalizeEggRank(rank: string | null | undefined): EggRank | null {
  const normalized = rank?.toLowerCase();
  if (normalized === 'ur' || normalized === 'sr' || normalized === 'r' || normalized === 'n') {
    return normalized;
  }
  return null;
}

export function getSummonVideoConfig(rank: EggRank | null, rarity: SummonRarity | null): SummonVideoConfig | null {
  if (rank) return SUMMON_VIDEO_BY_RANK[rank];
  if (rarity) return SUMMON_VIDEO_FALLBACK_BY_RARITY[rarity];
  return null;
}

export function getVideoRevealDelayMs(rank: EggRank | null): number {
  if (rank === 'ur') return SUMMON_UR_DURATION_MS;
  if (rank === 'sr') return 3800;
  if (rank === 'r') return 2800;
  return 2000;
}

export function getCrackLeadMs(rank: EggRank | null): number {
  if (rank === 'ur') return 520;
  if (rank === 'sr') return 420;
  if (rank === 'r') return 340;
  return 260;
}

export function getSummonSfxStartDelayMs(rank: EggRank | null): number {
  if (rank === 'ur' || rank === 'sr') return 180;
  if (rank === 'r') return 140;
  return 120;
}

export function getHatchTransitionVideoSource(rank: EggRank | null): number | null {
  if (!rank) return null;
  return HATCH_TRANSITION_VIDEO_BY_RANK[rank];
}
