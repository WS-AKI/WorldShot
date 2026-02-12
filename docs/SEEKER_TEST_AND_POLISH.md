# Seeker 実機テスト → 修正 → UI/UX 仕上げ → 動画・README

**進め方:** シーカーで一度試す → エラーを直す → UI/UX を完璧に → 動画と README を作る。

---

## Phase 1: Seeker で試す

### 事前準備

- Development Build の APK をビルド（`eas build --profile development --platform android`）または `npx expo run:android --device`
- Seeker に APK をインストール
- ウォレット（Phantom 等）を Seeker にインストール・Devnet に切り替え
- `.env` に `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` を設定済み

### テストする流れ（エラー・違和感をメモ）

1. **起動** … クラッシュ・白画面・オンボーディング表示
2. **Connect Wallet** … MWA 起動・接続・残高表示
3. **My Battle** … モード選択 → 写真（カメラ/ギャラリー）→ PAY SOL / PAY SKR
4. **マッチング** … 「Searching for opponent...」→ バトル中カード
5. **Judge** … 一覧表示・VOTE・投票時の +1 SKR ポップ・スタミナ
6. **Profile** … ランク・戦績・言語切替・チーム
7. **タブ切り替え** … フェード・ハプティック
8. **LIVE ティッカー** … ホーム上部のマーキーが流れているか

### メモするもの

- クラッシュ・エラーメッセージ（画面・ログ）
- レイアウト崩れ・はみ出し・文字切れ
- タップが効きにくい・反応が遅い
- 分かりにくい・違和感のある UI

---

## Phase 2: エラーを直す

- Phase 1 で出たエラーを優先して修正
- 必要なら `npx expo start --dev-client` でログを確認しながら再現・修正

---

## Phase 3: UI/UX を「これ以上ない」まで仕上げる

- Phase 1 のメモ（レイアウト・反応・分かりにくさ）を潰す
- 余白・フォントサイズ・コントラスト・タップ領域の最終調整
- スケルトン・アニメーション・Toast のタイミングや文言の微調整
- アクセシビリティ（重要なボタンに accessibilityLabel 等）

---

## Phase 4: 動画と README を作成

- **動画:** 3分デモ（接続 → エントリー → マッチング → Judge → Profile）。オンボーディング・ライブティッカー・SKR ポップが映るように
- **README:** 実機で確認した内容に合わせて手順や注意点を更新（必要なら）

---

## この順で進めたあと

- 提出フォームにリポジトリ URL・デモ動画 URL を記載
- 「審査用 3 分デモは README の該当節を参照」と明記

