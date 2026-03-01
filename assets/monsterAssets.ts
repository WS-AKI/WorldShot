// 卵・エフェクト等の静的なアセット定義
// モンスター画像は src/utils/monsterRegistry.ts（自動生成）の REGISTRY を参照すること。
export const MONSTER_ASSETS = {
  mystery: require('./images/monsters/egg_mystery.webp'),
  eggs: {
    ur: require('./images/monsters/egg_ur.webp'),
    sr: require('./images/monsters/egg_sr.webp'),
    r: require('./images/monsters/egg_r.webp'),
    n: require('./images/monsters/egg_n.webp'),
  },
  effects: {
    magicCircle: require('./images/effects/magic_circle.png'),
  },
} as const;
