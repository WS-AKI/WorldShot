# WorldShot

**[🎥 Watch the 3-Minute Demo Video](https://www.youtube.com/watch?v=XEnxSqnYaao)**

写真で勝負するバトルに SOL または Seeker Coin (SKR) でエントリーし、ジャッジの投票で勝敗が決まる **Solana Mobile dApp**（Monolith Hackathon 提出用）。

---

## 🎯 審査員の方はここから（3分デモ）

**約3分**で「ウォレット接続 → バトル参加 → ジャッジ → プロフィール」まで体験できます。  
→ **[審査用デモ：3分でできる手順](#審査用デモ3分でできる手順monolith-hackathon)** を参照してください。

- **審査員用1枚スクリプト:** [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md)  
- **プライバシーポリシー:** [docs/PRIVACY_POLICY.md](docs/PRIVACY_POLICY.md)  
- **提出前チェック（フォーム用コピペ・動画チェック・ピッチ一言）:** [docs/SUBMISSION_CHECKLIST.md](docs/SUBMISSION_CHECKLIST.md)

#### デモ動画（Demo Video）

デモ動画には **接続 → エントリー → マッチング → Judge → Profile** の 5 項目が含まれていることを提出前に確認してください。詳細は [docs/SUBMISSION_CHECKLIST.md](docs/SUBMISSION_CHECKLIST.md) を参照。

**動画リンク:** [Watch the 3-Minute Demo Video](https://www.youtube.com/watch?v=XEnxSqnYaao)

| 時刻 | 内容 |
|------|------|
| **0:00** | **Problem & Solution** — 既存の Play-to-Earn の「UX の悪さと退屈さ」を、日常の「写真」で解決。 |
| **0:13** | **Phase 1 (Snap & Battle)** — Solana Mobile Wallet Adapter (MWA) を活用したオンチェーンでのシームレスなバトルエントリー。 |
| **0:28** | **Phase 2 (Vote to Earn)** — ガス代の摩擦をゼロにするオフチェーン報酬設計（ハイブリッド・アーキテクチャ）による分散型ジャッジ。 |
| **0:38** | **Phase 3 (Summon & Evolve)** — プレイヤーの行動履歴と写真属性を反映した Generative AI モンスター生成。 |
| **1:08** | **Ultimate Evolution (The Wow Factor)** — 汎用エフェクトから固有の最高レアリティ（UR）へと至る、圧倒的な品質の動的進化 VFX。 |

#### 遊び方の注意（Usage & local laws）

- **顔の撮影について:** 国・地域によっては、**他人の顔を無断で撮影・公開することが法律で禁じられている場合があります**（例：タイ王国では肖像権・プライバシーに関する法規制に注意が必要です）。バトル用の写真は**自分が撮影した被写体について権利を持っているもの**に限り使用し、**他人の顔が写り込む場合は本人の同意を得る**か、写らないように撮影してください。不確かな場合は風景・料理・物品など、人物の顔が識別されない被写体での参加を推奨します。
- **Photo usage:** In some countries (e.g. Thailand), photographing or publishing others’ faces without consent may be restricted by law. Use only photos you have the right to use; obtain consent if others’ faces are visible, or prefer subjects where faces are not identifiable (e.g. scenery, food, objects).

---

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Monolith Hackathon（提出用）

### Pitch（1〜3 行）

**WorldShot** は、写真で勝負するバトルに SOL または Seeker Coin (SKR) でエントリーし、ジャッジの投票で勝敗が決まる Solana Mobile dApp です。Devnet 専用で、審査員には Admin 画面から任意アドレスへ仮想 SKR を Airdrop できます。

**ピッチで使える一言（任意）:**  
「MWA・Devnet・SKR で Solana Mobile 要件を満たしています。」「デモは Bot マッチで安定して再生できます。」  
→ 全文・コピペ用は [docs/SUBMISSION_CHECKLIST.md](docs/SUBMISSION_CHECKLIST.md) を参照。

---

### Devnet・仮想トークンについて

- **ネットワーク:** 本アプリは **Devnet のみ**使用しています。本番メインネットの SOL / 実在トークンは使用しません。
- **仮想 SKR:** アプリ内の「Seeker Coin (SKR)」は **Devnet 上の SPL トークン**です。`constants/tokens.ts` の `SKR_MINT_ADDRESS` を Devnet の Mint に設定してください。審査時は「仮想トークンでのデモ」としてご説明ください。デモモード時はウォレット未接続でも**仮想 SKR**でバトル・ジャッジを体験できます。
- **手数料プール（OPERATOR）:** デモ用の運営プールアドレスはダミーです（`constants/admin.ts`）。本番では実アドレスに差し替えます。

**Note regarding the Battle System:**  
**Real battles:** The battle score (my_votes / opp_votes) is **driven by Judge tab votes in real time**. The app polls the database; when judges vote in the Judge tab, that battle’s score updates on the battle screen. First to 15 votes wins.  
**Practice mode:** Score is simulated locally for demo flow (no DB save).  
**Demo / Devnet:** When using demo mode (no wallet), virtual SKR is used so you can experience battles and Judge without Devnet SOL/SKR.

---

### Tech Stack & System Architecture

WorldShot is built for **Monolith (Solana Mobile)** with a focus on seamless mobile UX, performance, and a hybrid on-chain/off-chain design that keeps gas and confirmation friction away from high-frequency actions.

| Layer | Technology | Role |
|-------|------------|------|
| **Frontend** | React Native (Expo) | Cross-platform mobile UI, file-based routing, dev client for MWA |
| **Media & VFX** | expo-video, expo-av | Seamless in-app VFX playback (summon, hatch, evolution) |
| **Backend & DB** | Supabase (PostgreSQL) | Battles, votes, profiles, stamina, matchmaking, off-chain economy |
| **Web3 / Chain** | Solana Mobile Wallet Adapter (MWA), SPL Token | Secure on-chain entry (SOL/SKR), Devnet-only for hackathon |
| **Generative AI & VFX** | Vertex AI, Luma AI | High-quality evolution VFX assets; compressed and bundled for instant playback |

#### Frictionless hybrid architecture

- **On-chain (MWA):** Battle entry payments (SOL or SKR) are executed as **secure on-chain transactions** via MWA. Users sign once per entry; UX stays clear and predictable.
- **Off-chain (Supabase):** Vote-to-Earn rewards and gacha/consumable flows are handled **off-chain** in Supabase. No extra gas or confirmation waits for voting or summon flows.
- **Result:** Users get a **single sign-in moment** for paid entry, and a **frictionless loop** for judging and collecting rewards—no gas anxiety or approval spam on the critical path.

#### Ultimate mobile performance & VFX optimization

- **Asset pipeline:** Evolution VFX generated with Generative AI (e.g. Luma) is **compressed to ~1–2 MB per clip** and bundled locally. An **asset map** (preload dictionary) is used so all clips are referenced by a single source of truth and stay within Metro bundler constraints.
- **Zero-delay playback:** Clips are resolved from the map at runtime with no network or lazy-load delay. Playback is gated on `readyToPlay` (with a short fallback) to avoid “no play” on slow devices.
- **Flicker-free transitions:** VFX layers use **flash-out and background color matching** so the handoff from video to the next screen (e.g. monster reveal) is **seamless and flicker-free**, at a level suitable for production mobile UX.

#### Robust economy & state management

- **Double-grant protection:** Reward (SKR) grants in the frontend are guarded by **strict lock control** (e.g. `useRef`-based guards) so that re-renders and tab switches cannot trigger **duplicate reward application**. Off-chain economy remains **consistent and auditable** from the user’s perspective.
- **Stamina and daily caps:** Judge and reward flows respect server-side or client-side stamina and daily limits so that high-frequency actions stay within the intended economy design.

---

### 審査用デモ：3分でできる手順（Monolith Hackathon） {#審査用デモ3分でできる手順monolith-hackathon}

審査員が **約3分** で「ウォレット接続 → バトル参加 → ジャッジ → プロフィール確認」まで一通り体験できる手順です。各ステップの **所要時間** と **確認ポイント** を明示しています。

| # | 手順 | 目安時間 | 操作 | 確認できること |
|---|------|----------|------|----------------|
| 1 | **ウォレット接続** | 〜30秒 | **My Battle** タブで「CONNECT WALLET」をタップ → Phantom 等で **Devnet** を選択して接続 | 画面上部に「WELCOME BACK」と Devnet SOL / SKR 残高が表示される |
| 2 | **バトル参加（支払い）** | 〜60秒 | 「READY TO BATTLE?」から **STREET** / **GALLERY** / **GRAND MUSEUM** のいずれかを選択 → 写真を撮影またはギャラリーから選択 → **「PAY X SOL」** または **「PAY Y SKR」** でエントリー | マッチング中表示のあと「バトル中」カード（You vs Rival・スコア）が表示される（または練習モードで送金なし体験） |
| 3 | **ジャッジ（投票）** | 〜45秒 | **Judge** タブへ移動 → 一覧からいずれかのバトルの「VOTE」をタップ → 2枚の写真のうち良い方をタップ | 「NICE VOTE! (+1 SKR)」等のトーストとスタミナ消費。練習モードならウォレット未接続でも10試合まで体験可能 |
| 4 | **プロフィール確認** | 〜20秒 | **Profile** タブで SKR 残高・ランク・戦績・言語設定を確認 | ランク・勝率・チーム欄が表示され、言語を8言語から切り替え可能 |
| 5 | **審査員向け: Admin** | 任意 | 管理者ウォレットで接続すると **Admin** タブが表示 → 「Airdrop SKR（Devnet）」で審査員のアドレスに仮想 SKR を送付 | 任意アドレスに Devnet SKR を Airdrop できる（審査用・テスト用） |

**デモ前の準備（審査員・デモ担当者）**

- ウォレットを **Devnet** に切り替えておく（Phantom: 設定 → 開発者設定 → ネットワーク変更）
- 審査員に SKR を渡す場合: 管理者が Admin タブから審査員のウォレットアドレスへ Airdrop

**✅ 審査チェックリスト（デモ後）**

- [ ] ウォレット接続（Devnet）が成功した
- [ ] バトルエントリー（SOL または SKR 支払い）ができた
- [ ] Judge で投票し、SKR 付与が確認できた
- [ ] Profile でランク・戦績・SKR 残高が表示された
- [ ] （任意）Admin から Airdrop で審査員アドレスに SKR を送付した

**English: 3-minute judge demo (summary)**

1. **My Battle** → Tap **CONNECT WALLET** → Connect with Phantom on **Devnet**.  
2. Tap **READY TO BATTLE?** → Pick a tier (STREET / GALLERY / GRAND MUSEUM) → Choose a photo → **PAY SOL** or **PAY SKR** to enter.  
3. **Judge** tab → Tap **VOTE** on a battle → Tap the better photo; **+1 SKR** per vote.  
4. **Profile** tab → Check SKR balance, rank, record, and language (8 languages).  
5. **(Optional)** As admin wallet: **Admin** tab → **Airdrop SKR** to any address (e.g. judge’s wallet).

---

### 従来のテキスト手順（参考）

1. **ウォレット接続**  
   My Battle タブで「CONNECT WALLET」を押し、Phantom 等で **Devnet** に接続します。

2. **バトル参加（支払い）**  
   「READY TO BATTLE?」からいずれかのモード（STREET / GALLERY / GRAND MUSEUM）を選び、写真を撮影または選択後、**「PAY X SOL」** または **「PAY Y SKR」** のいずれかでエントリーします。

3. **ジャッジ（投票）**  
   Judge タブに移動し、表示された 2 枚の写真のうち良い方をタップして投票します。1 投票ごとに **+1 SKR** が付与されます（スタミナ消費）。

4. **プロフィール確認**  
   Profile タブで SKR 残高・戦績・チーム情報を確認できます。

5. **審査員向け: Admin から SKR 付与**  
   管理者用ウォレットで接続すると Admin タブが表示されます。「Airdrop SKR（Devnet）」で**任意のアドレス**（審査員のウォレットなど）に仮想 SKR を送付できます。

---

### ADMIN_ADDRESS の設定

Admin タブを表示するには、**Admin として使う Devnet ウォレットアドレス**を設定します。

- **方法（推奨）:** `.env` に次を追加し、自分の Devnet ウォレットアドレスに書き換えます。  
  `EXPO_PUBLIC_ADMIN_ADDRESS=あなたのDevnetウォレットアドレス`
- 未設定の場合は `constants/admin.ts` のデフォルト値が使われます。変更後は Metro を再起動（`npx expo start --clear`）してください。

## Solana Mobile (Saga/Seeker) & Development Build

WorldShot は **Solana Mobile Stack (SMS)** の **Mobile Wallet Adapter (MWA)** を使用します。**Expo Go では動きません**。Saga/Seeker 実機で Phantom 等と連携するには **Development Build** が必要です。

1. **USB で Seeker を接続して実機でビルド・起動する場合**  
   - **端末の USB デバッグを有効にする**（設定 → 開発者向けオプション → USB デバッグ）  
   - `adb devices` で端末が認識されているか確認（例: `SM02G4061953471	device`）  
   - **ターミナルで対話的に**次のいずれかを実行（端末選択のプロンプトが出たら接続中の実機を選ぶ）:
     - `npm run android:device`
     - `npx expo run:android --device`
   - 端末を1台だけ接続している場合は、シリアルを指定して非対話で実行することもできる:
     - `ANDROID_SERIAL=<adb devices で表示されたID> npx expo run:android`
   - 初回ビルドは 10〜20 分かかることがあります。2回目以降はキャッシュで短くなります。  
   - **アプリが起動しない・白画面・「応答なし」になる場合**（重要）  
     Development Build は **Metro（開発サーバー）に接続しないとアプリが動きません**。次の順で実行してください。  
     1. **ターミナル1**: Metro を起動  
        ```bash
        cd /Users/jirapornkahaloon/WorldShot
        npm run start:dev-client
        ```
        （または `npx expo start --dev-client --port 8081`）  
     2. **ターミナル2**: USB で接続した実機から Metro に届くようにポート転送  
        ```bash
        adb reverse tcp:8081 tcp:8081
        ```
     3. **実機で WorldShot アプリを開く**  
     4. ログはターミナル1（Metro）に表示されます。  
     - シーカーと Mac が同じ Wi‑Fi の場合は、Metro が表示する `exp://192.168.x.x:8081` を実機の Expo Dev Client で入力して接続することもできます。USB だけなら `adb reverse` が確実です。

   - デバッグするときは、別ターミナルで `npx expo start --dev-client` を実行してからアプリを開く（ログは Metro のターミナルに表示される）

2. **EAS で APK だけ作る場合**  
   - `npx eas build --profile development --platform android` で APK をビルド  
   - 生成された APK を端末にインストール  
   - `npx expo start --dev-client` で開発サーバーに接続して起動

`eas.json` の `development` プロファイルで `developmentClient: true` が設定済みです。Seeker Coin (SKR) のオンチェーン残高を表示するには `lib/solana-mwa.ts` の `SKR_MINT_DEVNET` を実際の SKR トークン Mint アドレスに差し替えてください。

### アプリアイコン（Seeker ホーム画面）をアプリ内ロゴと揃える

Seeker のホーム画面に表示されるアプリアイコンを、アプリ内で使っている **WorldShot ロゴ（同心円マーク）** と同じデザインにしたい場合は、アイコン用画像を差し替えてください。

- **参照:** アプリ内ロゴの見た目は `components/ConcentricCircleLogo.tsx` で定義されています（シアン系の同心円3本＋中央のドット、暗い背景）。
- **差し替え先:** `app.json` で指定している次のファイルを、同じデザインで書き出した PNG に差し替えます。  
  - `assets/images/splash-icon.png`（メインアイコン・スプラッシュ）  
  - `assets/images/android-icon-background.png`（Android アダプティブアイコン用背景）  
  - `assets/images/android-icon-monochrome.png`（単色版、任意）
- **手順の詳細:** [docs/APP_ICON.md](docs/APP_ICON.md) に、ロゴの仕様と書き出しサイズ・再ビルド手順をまとめています。

## 環境変数（APIキー・秘密鍵）

機密は `.env` にのみ書きます。`.env` は Git に含めません。

**Expo SDK 49 以降:** アプリ内で読み込むには変数名の先頭に `EXPO_PUBLIC_` をつけてください。

1. `.env.example` を `.env` にコピーする  
   ```bash
   cp .env.example .env
   ```
2. `.env` を開き、次の変数に Supabase の URL と Anon Key を入れる（Supabase Dashboard → Settings → API で確認）
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
3. 既存の `.env` で `SUPABASE_URL` / `SUPABASE_ANON_KEY` を使っている場合は、上記の名前に変更するか、`.env.example` を参考に追加する
4. 環境変数を変更したら **Metro を止めてキャッシュクリアしてから再起動**する（下記「キャッシュクリア」参照）

**「Server responded with 429」が出る場合**  
未設定時は Ankr のパブリック RPC（rpc.ankr.com）を使用しており、公式 RPC より 429 が出にくいです。まだ出る場合は `.env` に `EXPO_PUBLIC_SOLANA_RPC_MAINNET` / `EXPO_PUBLIC_SOLANA_RPC_DEVNET` を Helius 等の URL に設定してください。残高は 30 秒キャッシュで重複リクエストを抑えています。

## Supabase（写真アップロード & バトルDB）

1. **Storage バケット作成**  
   Supabase Dashboard → Storage → New bucket で `battle-photos` を作成し、**Public** にしてください。

2. **バトルテーブル作成**  
   Supabase Dashboard → SQL Editor で `supabase/migrations/001_create_battles.sql` の内容を貼り付けて実行してください。

3. **Admin 機能を動かす（KPI・Fill with Bot・Generate Dummy Battles 等）**  
   Admin タブの KPI 表示やダミーバトル生成を有効にするには、次のマイグレーションを **順番に** SQL Editor で実行してください。  
   詳細は `docs/SUPABASE_MIGRATIONS.md` を参照してください。  
   - 最低限: `004_system_settings.sql`（メンテナンススイッチ）、`005_admin_stats.sql` または `007_admin_stats_skr.sql`（KPI ビュー）、`006_votes_table.sql`（投票テーブル）  
   - 一括実行用の例: `supabase/run_in_sql_editor.sql` に主要なテーブル・ビューがまとまっています。既に 001 で `battles` を作成済みの場合は、004 以降の部分だけ実行しても構いません。

4. **キー**  
   URL と anon key は `.env` の `EXPO_PUBLIC_SUPABASE_URL` と `EXPO_PUBLIC_SUPABASE_ANON_KEY` で設定します（Expo SDK 49+ でアプリ内に読み込まれます）。

## キャッシュクリア（環境変数変更後・白画面・ルート警告が出る場合）

1. ターミナルで Metro を **Ctrl+C** で停止する  
2. 次を実行してから再起動する  
   ```bash
   cd /Users/jirapornkahaloon/WorldShot
   npx expo start --clear
   ```  
   または開発ビルドで実機に出す場合  
   ```bash
   npx expo run:android --device
   ```  
   （`--clear` は Metro のキャッシュをクリアします）

## コードを Gemini 等に送る場合（やり方B）

- **このリポジトリをそのまま送って大丈夫です。** APIキーや秘密鍵はコードに書いておらず、`.env` で読み込んでいます。
- **送付時は `.env` を送らないでください。** `.env` は `.gitignore` に入っているので、Git で共有しなければ含まれません。
- 相手に渡すだけの ZIP やフォルダコピーをする場合は、`.env` フォルダ／ファイルを含めないようにしてください。

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.

- ## ⚠️ アイデア・コードの利用について

本プロジェクトのアイデアおよびソースコードの著作権は制作者に帰属します。

- **無断でのアイデア盗用・コードの再配布・ハッカソン等への流用は固くお断りします。**
- もし本作品を参考にブラッシュアップしたい、または二次利用したい場合は、**必ず事前に一言お声がけください。**

リスペクトのあるクリエイターの方からのご連絡は歓迎します。一緒に面白いものを作りましょう！
