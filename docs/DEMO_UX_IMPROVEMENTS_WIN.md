# 優勝を狙うデモアプリ改善案（世界一のゲームデザイナー視点）

審査フィードバック（STICKINESS 65–75、UX 72–80、INNOVATION 75–82、PRESENTATION 70–78）と厳格評価ドキュメントを踏まえ、**デモアプリとして完成度を最大化**するための改善案をまとめます。

---

## 1. バトルの「本物感」と一貫性（最優先・実装済み）

### 問題
- バトル中のスコアが **setInterval + 乱数** で決まっており、Judge タブの投票がそのバトルのスコアに反映されない。
- 「ジャッジの投票で勝敗が決まる」と説明すると説明が難しくなる。

### 実施した改善
- **リアルバトル**では、スコアを **DB ポーリング**（`getBattleStatus`）で取得し、**Judge タブの投票がそのままバトル画面に反映**されるように変更。
- 先に 15 票に達した方で勝敗確定。`updateBattleResult` で DB に結果を保存。
- バトルカードに **「Live votes from Judge tab」**（Judgeタブの投票でリアルタイム更新）を表示し、審査員に「投票とスコアが連動している」ことを明示。
- **練習モード**のみ従来どおりクライアント側シミュレーション（スコアはDBに保存しない）。

### デモでの伝え方
- 「**リアルバトルでは、Judge タブで誰かが投票すると、そのバトルのスコアがここでリアルタイムで増えます。先に15票取った方が勝ちです。**」
- 審査員に「Judge タブで、今表示されているバトルに投票してみてください」と誘導すると、バトル画面の数字が増えることを体験してもらえる。

---

## 2. デモ用「仮想 SKR」で体験の完結

### 問題
- Devnet で SOL/SKR が入手できない環境でも、デモで一通り体験できると説得力が増す。

### 実施済み・推奨
- **IS_DEMO_MODE**（`src/config/gameConfig.ts`）が true のとき:
  - ウォレット接続なしで **DEMO_WALLET_ADDRESS** として接続扱い。
  - **DEMO_INITIAL_SKR**（例: 5000）を仮想 SKR として表示し、バトルエントリー・ジャッジ・チーム作成などが「仮想 SKR」で体験可能。
- README に「デモモード時はウォレット未接続でも仮想 SKR でバトル・ジャッジを体験できます」を追記済み。

### デモでの伝え方
- 「**審査用デモでは、ウォレットを繋がなくても仮想 SKR でバトルとジャッジを体験できます。本番では Devnet/メインネットの SOL・SKR を使用します。**」

---

## 3. 未使用コード・Alert・console（完成度で差がつく）

### 未使用コード
- **index.tsx の DEMO_IMAGES**: 現行コードでは未使用のため削除推奨（既に削除済みの可能性あり）。残っていれば削除。

### Alert → Toast
- **確認必須**（例: チーム脱退してよいいか）は Alert のままでも可。
- **結果通知・エラー**は Toast に寄せると、世界観が統一され「完成度」でプラス。
- 対象: profile（脱退以外のエラー）、judge（報告結果）、admin（Airdrop 結果・エラー）、team（作成・参加・脱退の結果・エラー）。日本語ハードコードは locale キーに移すと多言語一貫。

### console
- 本番で不要なログは **`if (__DEV__) console.error(...)`** に統一。
- 特に `lib/supabase-battles.ts` の `console.error`、`profile.tsx` の `console.error(e)` を __DEV__ でラップすると「きちんしてる」印象が増す。

---

## 4. GameRules 統一・OPERATOR 明示

- **GameRules**: `constants/GameRules.ts` と `src/constants/GameRules.ts` の二重定義を解消し、参照を 1 か所に統一（時間があれば実施）。
- **OPERATOR_WALLET_ADDRESS**: ダミーのままでも可。README に「手数料プールはデモ用ダミー」と明記済みで、審査時の説明がしやすくなる。

---

## 5. プレゼン・デモの一言（PRESENTATION 加点）

- **デモ冒頭またはバトル説明で:**  
  「**バトルのスコアは、Judge タブの投票でリアルタイムに決まります。今はデモなので、同じ端末で Judge タブに移動して投票すると、こちらの数字が増えるのが見えます。**」
- **練習モードについて:**  
  「**練習モードは送金なしで、スコアはシミュレーションです。本番のバトルは Judge の投票で勝敗が決まります。**」

---

## 6. 習慣化・日次利用（STICKINESS の伸ばし方）

- 現状: スタミナ・ランク・SKR・LiveTicker で「またやりたい」設計はある。
- 追加で検討できること（時間次第）:
  - **デイリーボーナス**: 初回ログインや初回ジャッジで小さな SKR ボーナスなど。
  - **「今日のミッション」**: 例「3バトルジャッジで +5 SKR」など、短い目標で日次ログインを促す。
  - README やピッチで「**習慣化**：スタミナ回復・日次ランク・SKR報酬で毎日触りたくなる設計」と一言添える。

---

## 7. エラー・バグ防止（100点に近づける）

- **バトルポーリング**: `getBattleStatus` / `updateBattleResult` を try/catch でラップ。ネットワークエラー時に Unhandled Rejection を防止。
- **連続失敗時の脱出**: ポーリングが 5 回連続で失敗したら、バトルを終了し Toast「接続に問題がありました。バトルを終了しました。」で詰みを防止。
- **updateBattleResult 失敗時**: 結果はローカルで表示し、保存失敗時は Toast「結果を保存できませんでした」＋ finishBattleCalledRef で二重送信を防止。
- **getProfile / getBattleStatus**: `.catch(() => {})` を追加し、プロフィール取得・フォーカス時の状態取得の未処理 reject を防止。
- **プログレスバー**: `HomeBattleCard` で `myVotes > 15` のときも 100% でクリップし、表示崩れを防止。

---

## 8. デモ動画・提出のための修正（シードボルト・画像）

- **デモモードでバトルは署名不要**: `IS_DEMO_MODE === true` のとき、バトルエントリーで **createAndSignTransaction を呼ばず**、`tx_signature: 'demo-sig-virtual-skr'` で DB に登録してマッチングへ進む。Seed Vault／ウォレットの署名ポップアップは出ず、「仮想SKRでバトル」がそのまま体験できる。
- **Summon 画像が映らない問題**: DB の `image_url` が空や壊れているとき、**ローカルアセット**（`assets/images/monsters/` の `egg_ur.webp`, `sr_dark_01_baby.webp`, `ur_fire_01_adult.webp` など）で表示するフォールバックを追加。画像は **assets/images/monsters/** に配置し、ファイル名は `src/utils/monsterAssets.ts` および `assets/images/monsters/README.md` に明記。
- **ログインボーナス**: 1日1回、Judge または Profile タブを開いたときに「スタミナ全回復」＋「BABY モンスターの進化時間を 30 分短縮」。習慣化・日次利用のインセンティブとして設定。

---

## 9. まとめチェックリスト（提出前）

- [x] リアルバトルのスコアを **Judge 投票と DB ポーリングで連動**させた
- [x] バトル画面に「Live votes from Judge tab」を表示
- [x] **ポーリングの try/catch と連続失敗時のバトル終了・Toast**
- [x] **getProfile / useFocusEffect getBattleStatus の .catch 追加**
- [x] **updateBattleResult 失敗時の Toast と結果表示**
- [x] **プログレスバー 100% クリップ**
- [x] バトル画面に「Live votes from Judge tab」を表示
- [x] README の Battle System Note を **リアルタイム Judge 連動**に更新
- [x] README にデモ用仮想 SKR・OPERATOR ダミーの説明を追記
- [x] DEMO_SCRIPT に Judge 投票とバトルスコア連動の見どころを追記
- [x] **デモモード時はバトルで署名スキップ（仮想SKR）** — シードボルトが立ち上がらない
- [x] **Summon 画像**: DB が空／壊れ時はローカルアセットで表示
- [ ] Alert を Toast に寄せ（確認必須以外）、console を __DEV__ に（時間があれば）
- [ ] GameRules 参照を 1 か所に統一（時間があれば）
- [ ] デモ動画・ピッチで「Judge の投票でバトルスコアが決まる」を一言説明する

---

**結論（エラー・バグ防止後）:** バトルの本物感に加え、ポーリングの try/catch・連続失敗時の脱出・Promise の .catch 追加・プログレスクリップで、**クラッシュや詰みを防ぎ「完成度」でさらに加点**しやすくなっています。

**結論（全体）:** バトルの本物感（Judge 連動）を実装し、デモ用仮想 SKR・README/DEMO 文言を整えることで、**USER EXPERIENCE と PRESENTATION で +5〜10 点程度の余地**があります。Alert/console のポリッシュとデモ時の一言で、優勝を狙える位置まで持っていけます。

---

## 10. デモ動画撮影前 UI/UX チェックリスト

動画で映える・審査員に伝わりやすい改善をまとめました。

### 第一印象・わかりやすさ
- **デモモードの明示**: 画面上に「DEMO — Virtual SKR」など小さなバッジを出すと、審査員が「仮想 SKR で体験中」と理解しやすい（実装推奨）。
- **オンボーディング**: 最後のスライドで「Judge の投票でスコアが決まります」を一言入れると、デモ説明と一致する。
- **DEV MODE バッジ**: デモ動画では「DEMO」の方が伝わりやすい場合あり。`DevnetBanner` と役割を分け、デモ時は Virtual SKR バッジを優先してもよい。

### 一貫性・完成度（時間があれば）
- **team.tsx**: Toast メッセージが英語ハードコード（"Please connect your wallet first.", "Team created" 等）。`useLocale` と locale キーに寄せると多言語対応・完成度アップ。
- **gacha.tsx**: 同様に "Connect wallet first.", "Set as Partner!" 等を locale 化。
- **Alert**: 確認必須（脱退・報告・Treasury）は Alert のまま。結果通知だけ Toast に寄せるのは済んでいる箇所が多い。

### 視覚的ポリッシュ（あれば映える）
- **マッチング中**: `HomeSearchingBox` の「Searching for opponent...」に軽いパルスやフェードがあると動画で見やすい。
- **VictoryOverlay**: 「Tap to close」のヒントがあると親切。
- **バトルカード**: 「Live votes from Judge tab」の行をやや大きく／色を強くすると、デモで言及しやすい。

### デモ動画で言う一言（PRESENTATION）
- 冒頭 or バトル説明: 「スコアは Judge タブの投票でリアルタイムに決まります。同じ端末で Judge に移動して投票すると、この数字が増えるのが見えます。」
- 練習モード: 「練習は送金なしで、本番バトルは Judge の投票で勝敗が決まります。」
