# 演出用動画フォルダ

このフォルダの動画が、召喚・孵化・進化の演出に使われます。

---

## 自分で動画を変えたいとき（コードは触りません）

**既存の動画の内容だけ差し替えたい場合**

- このフォルダの該当ファイルを **同じファイル名** で上書きするだけです。  
- **コードや設定の変更は不要です。**

**進化演出の新規動画を追加したい場合**

1. 動画ファイルをこのフォルダに置く  
2. `src/config/monsterRegistry.ts` の **`EVOLUTION_VIDEOS`** に1行追加する  
3. その動画を使いたいモンスターの `evolutionVideo` を、追加したキーにすればOK  

**Summon（召喚）・Hatch（孵化）の動画**  
- 差し替えは同じファイル名で上書きすればOK。参照は `src/config/summon-effects.ts` で行っています。

---

## Current rank mapping (Summon)

- `N` -> `summon-n-blue-digital-lite.mov`
- `R` -> `summon-r-magma-lite.mov`
- `SR` -> `summon-sr-golden-runes-lite.mov`
- `UR` -> `summon-ur-massive-lightning-lite.mov`

## Hatch transition mapping (photo -> baby reveal)

- `N` -> `hatch-n-glowing-blue-lite.mov`
- `R` -> `hatch-r-thick-rocky-lite.mov`
- `SR` -> `hatch-sr-intricate-golden-lite.mov`
- `UR` -> `hatch-ur-all-energy-lite.mov`

## Evolution mapping (baby -> adult)

実際の参照は `src/constants/evolutionVideoMap.ts`（圧縮動画は `compressed/`）と `src/config/monsterRegistry.ts` で行っています。差し替えは同じファイル名で上書きすればコード不要です。**UR 進化**で属性・種族IDに一致する動画がない場合はフォールバック動画を一律再生します。ブロックチェーン・黒曜石など UR に相応しい映像に差し替える場合は、`compressed/` に `ur_fallback.mp4` を配置し、`src/constants/evolutionVideoMap.ts` の `UR_FALLBACK_VIDEO` の参照先を変更してください。

- `SR WATER 01` -> `evolution-sr-water-spiraling-refresh-lite540.mp4` など
- `UR FIRE 01` -> `evolution-ur-fire-ground-cracks-lite.mov`
- `SR DARK 01` -> `evolution-sr-dark-singularity-lite.mov`

## Naming rules

- `summon-[rank]-[theme]-lite.mov` for runtime-optimized in-app assets
- `hatch-[rank]-[theme]-lite.mov` for hatch transition assets
- `evolution-[rank]-[theme]-lite.mov` for evolution transition assets
- `summon-[rank]-[theme]-mobile.mov` for intermediate compressed assets
- `summon-[rank]-[theme].mp4` for original source backups (store outside this repo)
- `summon-[rank]-[theme]-watermarked.mp4` for temporary/watermarked variants

## Size target for mobile

- Prefer `<= 3 MB` per summon video for smooth download/install size.
- Current compressed set: about `13 MB` total (`41 MB` original -> `13 MB` compressed).
- Current hatch transition set: about `10 MB` total.
- Current evolution set: about `12 MB` total.
- Compression command (macOS): `xcrun avconvert -p Preset960x540 ...`

---

## 一括圧縮（1〜2MB 目標）

`assets/videos/effects` 内の全 .mp4 を画質を維持しつつ 1〜2MB 程度に圧縮し、`compressed` フォルダに保存するスクリプトがあります。

### 必要なツール: ffmpeg

**macOS (Homebrew):**
```bash
brew install ffmpeg
```

**Ubuntu / Debian:**
```bash
sudo apt update && sudo apt install -y ffmpeg
```

**Windows:** [ffmpeg 公式](https://ffmpeg.org/download.html) からビルドをダウンロードし、PATH に追加してください。

### 実行方法

プロジェクトルートで:

```bash
npm run compress-effect-videos
```

または直接:

```bash
node scripts/compress-effect-videos.js
```

### オプション

- 縦幅を 1280px にしたい場合:  
  `node scripts/compress-effect-videos.js --height=1280`
- 目標ファイルサイズを 2MB にしたい場合:  
  `node scripts/compress-effect-videos.js --target-mb=2`
- **孵化 UR が重くてサクサク進まない場合**（低スペック端末向け）:  
  `node scripts/compress-effect-videos.js --height=360 --target-mb=0.8` で軽量版を再生成し、`compressed/hatch-ur-all-energy-refresh-lite540.mp4` を上書きしてください。

### 出力先

- 圧縮後のファイルは **`assets/videos/effects/compressed/`** に保存されます（フォルダは自動作成）。
- 元のファイル名はそのまま維持されます。
- 音声トラックがない動画は音声を出力せず、ある動画は AAC 96kbps で再エンコードして容量を抑えています。
