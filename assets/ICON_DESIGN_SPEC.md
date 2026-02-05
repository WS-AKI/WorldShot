# WorldShot アイコン・スプラッシュ デザイン仕様

アプリのメインアイコン（ホーム画面）とスプラッシュ（起動時）をかっこよくするための仕様です。

---

## カラーパレット（アプリと統一）

| 用途 | 色コード | 例 |
|------|----------|-----|
| 背景 | `#050508` | ほぼ黒 |
| メイン（ネオンシアン） | `#00f3ff` | アイコン・ロゴ |
| アクセント（マゼンタ） | `#ff0055` | グロー・影 |
| ゴールド（任意） | `#ffd700` | アクセント |

---

## 1. メインアイコン（icon.png）

- **サイズ:** 1024 × 1024 px（必須）
- **背景:** 単色 `#050508` または透明（Android の場合は adaptive で背景色指定）
- **モチーフ案:**
  - カメラのレンズ（円形＋中心の点）をネオンシアン `#00f3ff` で
  - 外枠に薄いマゼンタ `#ff0055` のグロー
  - シンプルで他アプリと並んでも目立つデザイン
- **保存先:** `assets/images/icon.png`

---

## 2. Android アダプティブアイコン

- **前景（foreground）:** 1024 × 1024 px、**中央 432×432 px にメインの形**（余白は透明）
- **背景（background）:** 1024 × 1024 px、単色 `#050508` またはグラデーション
- **モノクロ（monochrome）:** 同じ形を白一色で（Android 13 のテーマアイコン用）
- **保存先:**
  - `assets/images/android-icon-foreground.png`
  - `assets/images/android-icon-background.png`
  - `assets/images/android-icon-monochrome.png`

---

## 3. スプラッシュ（起動画面）

- **推奨サイズ:** 1284 × 2778 px（iPhone 14 Pro Max）または 1080 × 1920 px
- **背景:** `#050508`
- **中央に:**
  - ロゴまたは「WorldShot」テキスト（ネオンシアン `#00f3ff`、グロー付き）
  - 下に小さく「PHOTO BATTLE • SEEKER」など（色 `#889bb5`）
- **保存先:** `assets/images/splash-icon.png`

---

## 作り方の例

1. **プレビューHTML:** `assets/icon-splash-preview.html` をブラウザで開き、デザインを確認。スクリーンショットで 1024×1024 と縦長を切り出して保存。
2. **Figma / Canva:** 上記サイズで新規作成し、同じ色・形で作成。PNG で書き出し。
3. **アイコンジェネレータ:** [icon.kitchen](https://icon.kitchen) などで Android アダプティブ用の前景・背景を生成。

反映後は `npx expo prebuild --clean` を実行するとネイティブ側に反映されます。

---

## 差し替え済み（今回反映）

- **icon.png** … ネオンシアンのレンズ＋マゼンタグローで差し替え済み。
- **splash-icon.png** … 上記アイコンと同じデザインで統一済み。
- **android-icon-foreground.png** … 上記アイコンと同じデザインで統一済み。
- **android-icon-background.png** / **android-icon-monochrome.png** … 既存のまま。単色背景・白抜きが必要な場合は `icon-splash-preview.html` を参考にデザインツールで書き出すか、[icon.kitchen](https://icon.kitchen) で生成してください。
