# モンスター画像アセット

このフォルダの画像は `src/utils/monsterAssets.ts` と `assets/monsterAssets.ts` から参照されます。  
現在の推奨拡張子は **`.webp`** です（安全のためコード側は `.png` フォールバックあり）。

## 卵（EGG）
- `egg_n.webp`
- `egg_r.webp`
- `egg_sr.webp`
- `egg_ur.webp`
- `egg_mystery.webp`

## 幼体（BABY）
- `*_baby.webp`（例: `sr_dark_01_baby.webp`, `ur_fire_01_baby.webp`）

## 成体（ADULT）
- `*_adult.webp`（例: `sr_dark_01_adult.webp`, `ur_fire_01_adult.webp`）

Summon タブ（`app/(tabs)/gacha.tsx`）やホームの相棒表示では、DB の `image_url` が空・無効な場合にここにある画像がフォールバックで使われます。
