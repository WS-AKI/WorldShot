// モンスター画像アセット管理（拡張性対応版）
// ファイル名規約:
//   - 卵: egg_{rank}.webp  (rank = n | r | sr | ur など)
//   - 謎卵: egg_mystery.webp
//   - モンスター: {rank}_{element}_{id}_{stage}.webp
//       rank   = n | r | sr | ur | ...
//       element= fire | water | thunder | dark | ...
//       id     = 01, 02, ...
//       stage  = baby | adult
//
// ※「存在する画像のみ」require で登録すること。

export const MONSTER_ASSETS = {
  // ガチャ前などで使うミステリー卵
  mystery: require('./images/monsters/egg_mystery.webp'),

  // 卵のレアリティ別画像
  eggs: {
    ur: require('./images/monsters/egg_ur.webp'),
    sr: require('./images/monsters/egg_sr.webp'),
    r: require('./images/monsters/egg_r.webp'),
    n: require('./images/monsters/egg_n.webp'),
  },

  // モンスター画像は「IDベース」でアクセスする
  // key 例: 'ur_fire_01_baby', 'sr_thunder_01_adult'
  monsters: {
    // --- UR FIRE ---
    ur_fire_01_baby: require('./images/monsters/ur_fire_01_baby.webp'),
    ur_fire_01_adult: require('./images/monsters/ur_fire_01_adult.webp'),
    ur_fire_02_adult: require('./images/monsters/ur_fire_02_adult.webp'),

    // --- UR WATER ---
    ur_water_01_adult: require('./images/monsters/ur_water_01_adult.webp'),

    // --- SR THUNDER ---
    sr_thunder_01_baby: require('./images/monsters/sr_thunder_01_baby.webp'),
    sr_thunder_01_adult: require('./images/monsters/sr_thunder_01_adult.webp'),
    sr_thunder_02_baby: require('./images/monsters/sr_thunder_02_baby.webp'),
    sr_thunder_02_adult: require('./images/monsters/sr_thunder_02_adult.webp'),

    // --- SR FIRE ---
    sr_fire_01_adult: require('./images/monsters/sr_fire_01_adult.webp'),

    // --- SR DARK ---
    sr_dark_01_baby: require('./images/monsters/sr_dark_01_baby.webp'),
    sr_dark_01_adult: require('./images/monsters/sr_dark_01_adult.webp'),

    // --- SR WATER ---
    sr_water_01_baby: require('./images/monsters/sr_water_01_baby.webp'),
    sr_water_01_adult: require('./images/monsters/sr_water_01_adult.webp'),

    // --- R FIRE / WATER ---
    r_fire_01_adult: require('./images/monsters/r_fire_01_adult.webp'),
    r_fire_01_baby: require('./images/monsters/r_fire_01_baby.webp'),
    r_water_01_baby: require('./images/monsters/r_water_01_baby.webp'),
    r_water_01_adult: require('./images/monsters/r_water_01_adult.webp'),

    // --- N DARK ---
    n_dark_01_baby: require('./images/monsters/n_dark_01_baby.webp'),
    n_dark_01_adult: require('./images/monsters/n_dark_01_adult.webp'),
  },

  // エフェクト（ガチャ演出用）
  effects: {
    magicCircle: require('./images/effects/magic_circle.png'),
  },
} as const;

