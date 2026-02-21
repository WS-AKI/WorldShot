export type EggRank = 'ur' | 'sr' | 'r' | 'n';
export type SummonRarity = 'common' | 'rare' | 'legendary';
export type SummonSfxLayer = 'charge' | 'crack';

type SummonVideoConfig = {
  source: number;
  opacity: number;
};

// Upload assets here and keep this map updated.
// Naming convention:
// - summon-[rank]-[theme][-watermarked].mp4
// - summon-[rank]-[charge|crack].mp3
const SUMMON_VIDEO_BY_RANK: Record<EggRank, SummonVideoConfig> = {
  ur: {
    source: require('@/assets/videos/effects/summon-ur-massive-lightning-refresh-lite720.mp4'),
    opacity: 0.94,
  },
  sr: {
    source: require('@/assets/videos/effects/summon-sr-golden-runes-lite.mov'),
    opacity: 0.9,
  },
  r: {
    source: require('@/assets/videos/effects/summon-r-magma-lite.mov'),
    opacity: 0.86,
  },
  n: {
    source: require('@/assets/videos/effects/summon-n-blue-digital-lite.mov'),
    opacity: 0.82,
  },
};

const SUMMON_VIDEO_FALLBACK_BY_RARITY: Record<SummonRarity, SummonVideoConfig> = {
  legendary: SUMMON_VIDEO_BY_RANK.ur,
  rare: SUMMON_VIDEO_BY_RANK.sr,
  common: SUMMON_VIDEO_BY_RANK.n,
};

// Hatch transition videos for "photo -> baby reveal" flow.
const HATCH_TRANSITION_VIDEO_BY_RANK: Record<EggRank, number> = {
  ur: require('@/assets/videos/effects/hatch-ur-all-energy-refresh-lite540.mp4'),
  sr: require('@/assets/videos/effects/hatch-sr-intricate-golden-lite.mov'),
  r: require('@/assets/videos/effects/hatch-r-thick-rocky-lite.mov'),
  n: require('@/assets/videos/effects/hatch-n-glowing-blue-lite.mov'),
};

export const SUMMON_SOUND_BY_LAYER: Record<SummonSfxLayer, Record<EggRank, number>> = {
  charge: {
    ur: require('@/assets/sounds/effects/summon-ur-impact.mp3'),
    sr: require('@/assets/sounds/effects/summon-sr-charge.mp3'),
    r: require('@/assets/sounds/effects/summon-r-impact.mp3'),
    n: require('@/assets/sounds/effects/summon-n-charge.mp3'),
  },
  crack: {
    ur: require('@/assets/sounds/effects/summon-crack-ur.mp3'),
    sr: require('@/assets/sounds/effects/summon-crack-sr.mp3'),
    r: require('@/assets/sounds/effects/summon-crack-r.mp3'),
    n: require('@/assets/sounds/effects/summon-crack-n.mp3'),
  },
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
  if (rank === 'ur') return 4300;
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
