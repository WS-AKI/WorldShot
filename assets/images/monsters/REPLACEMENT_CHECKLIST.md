# Monster Image Replacement Checklist

このリストのファイルを**同名で上書き**すれば、コード変更なしで差し替えできます。

## 1) Eggs

- [ ] `egg_mystery.webp`
- [ ] `egg_n.webp`
- [ ] `egg_r.webp`
- [ ] `egg_sr.webp`
- [ ] `egg_ur.webp`

## 2) UR

- [ ] `ur_fire_01_baby.webp`
- [ ] `ur_fire_01_adult.webp`
- [ ] `ur_fire_02_adult.webp`
- [ ] `ur_water_01_adult.webp`

## 3) SR

- [ ] `sr_thunder_01_baby.webp`
- [ ] `sr_thunder_01_adult.webp`
- [ ] `sr_thunder_02_baby.webp`
- [ ] `sr_thunder_02_adult.webp`
- [ ] `sr_fire_01_adult.webp`
- [ ] `sr_dark_01_baby.webp`
- [ ] `sr_dark_01_adult.webp`
- [ ] `sr_water_01_baby.webp`
- [ ] `sr_water_01_adult.webp`

## 4) R

- [ ] `r_fire_01_baby.webp`
- [ ] `r_fire_01_adult.webp`
- [ ] `r_water_01_baby.webp`
- [ ] `r_water_01_adult.webp`

## 5) N

- [ ] `n_dark_01_baby.webp`
- [ ] `n_dark_01_adult.webp`

## Fast Safe Workflow

1. 透かしなし画像を用意
2. 可能なら `webp` / 1024px程度に最適化
3. 上記ファイル名へリネーム
4. `assets/images/monsters` に上書き
5. `npx expo start -c` でキャッシュクリア
6. 召喚→孵化→進化を1周確認

## Notes

- `download*.jpeg/png` は参照に使っていないので、差し替え対象外です。
- 新しいモンスターを増やす場合は、`assets/monsterAssets.ts` の `require` 追加が必要です。
