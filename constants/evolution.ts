/**
 * 進化段階の定数（卵 → 幼体 → 成体）
 * デバッグ用の強制進化や、表示・ステータス計算に利用
 */
export const EVOLUTION_STAGES = {
  EGG: {
    status: 'EGG' as const,
    imageUrl: 'https://images.unsplash.com/photo-1484069555208-8f8bd8a83494?w=600&q=80',
    defaultLevel: 0,
    namePrefix: '',
  },
  BABY: {
    status: 'BABY' as const,
    imageUrl: 'https://images.unsplash.com/photo-1504450874802-0ed58ffa3458?w=600&q=80',
    defaultLevel: 1,
    namePrefix: 'Baby ',
  },
  ADULT: {
    status: 'ADULT' as const,
    imageUrl: 'https://images.unsplash.com/photo-1535083252457-6080fe29be45?w=600&q=80',
    defaultLevel: 10,
    namePrefix: 'Elder ',
  },
} as const;

export type EvolutionStageKey = keyof typeof EVOLUTION_STAGES;
export type EvolutionStageStatus = (typeof EVOLUTION_STAGES)[EvolutionStageKey]['status'];

/** モンスターの見た目方向性（将来の画像生成用） */
export type MonsterStyle = 'COOL' | 'CUTE' | 'MYSTICAL';

/** スタイルごとのAIプロンプトキーワード（将来使用） */
export const STYLE_PROMPTS: Record<MonsterStyle, string> = {
  COOL: 'sharp edges, fierce, muscular, dynamic lighting, cyberpunk or fantasy warrior vibe',
  CUTE: 'round shapes, fluffy, chibi, pastel colors, soft lighting, disney or ghibli vibe',
  MYSTICAL: 'translucent, glowing, ethereal, floating, mysterious runes, cosmic vibe',
};
