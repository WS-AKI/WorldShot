// 卵・エフェクト等の静的なアセット定義
// モンスター画像は src/utils/monsterRegistry.ts（自動生成）の REGISTRY を参照すること。
// 召喚画面アイコン＝egg1、図鑑リスト用は monsterAssets.getEggImageForList()（egg2）
const egg1 = require('./images/monsters/monsters_final/egg1.png');
const egg2 = require('./images/monsters/monsters_final/egg2.png');
export const MONSTER_ASSETS = {
  mystery: egg1,
  eggs: {
    ur: egg2,
    sr: egg2,
    r: egg2,
    n: egg2,
  },
  effects: {
    magicCircle: require('./images/effects/magic_circle.png'),
  },
} as const;
