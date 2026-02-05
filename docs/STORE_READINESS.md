# WorldShot - Solana Mobile / Seeker ストア出し完成度

## 総合評価: **約 55〜60%**

ストアに「出せる」状態にするには、あと数ステップの必須対応が必要です。  
「遊べるデモ」としてはかなり完成しているが、「本番のウォレット接続・決済」がまだモックのままです。

---

## ✅ すでにできていること

| 項目 | 状態 |
|------|------|
| **MWA ライブラリ** | `connectWallet` / `createAndSignTransaction`（SOL・SKR）実装済み。ネイティブビルド時のみ有効。 |
| **バトル作成** | 写真アップロード、SOL/SKR 決済、tier、貢献ポイント、Supabase 保存。 |
| **ジャッジ** | 投票、スタミナ、SKR 報酬、チームスコア加算、ローカル通知（Alert）。 |
| **プロフィール** | チーム参加・脱退、ランク、マッチング待ち一覧、Cancel Battle（DB 更新）。 |
| **Admin** | Fill with Bot、ダミー投票注入、ダミーバトル生成、メンテナンスモード。 |
| **Supabase** | battles, votes, profiles, teams, reports, monthly_themes、マイグレーション整備。 |
| **EAS** | development / preview / production のビルド設定。 |
| **app.json** | 名前・スキーム・intentFilters・説明（Saga/Seeker 向け）設定済み。 |

---

## ❌ ストア出し前に必須の対応（ここで一気に完成度が上がる）

### 1. **本物のウォレット接続（最重要）**  
**現状:** `index.tsx` で `connectWalletMock()` を使っている。  
**必要なこと:** 「CONNECT WALLET」押下時に `lib/solana-mwa` の `connectWallet()` を呼ぶ。  
- MWA が使えるのは **開発ビルド（development build）** のみ。Expo Go ではモックのまま。  
- 接続後は **SOL/SKR 残高を `getSolBalance` / `getSkrBalance` で取得**し、表示・残高チェックに使う。

→ ここを直すと「本番のウォレットでエントリー・決済」ができるようになり、完成度が大きく上がる。

### 2. **本番ネットワーク・定数の切り替え**  
**現状:** `lib/solana-mwa.ts` が `https://api.devnet.solana.com` 固定。  
**必要なこと:**  
- 本番用は Mainnet（または Seeker 指定の RPC）に切り替え。  
- `constants/GameRules.ts` のエントリー料を本番値（SOL: 0.01/0.05/0.1、SKR: 500/2500/5000 等）に変更。  
- `constants/admin.ts` の `ADMIN_ADDRESS` / `OPERATOR_WALLET_ADDRESS` を本番ウォレットに。

### 3. **Admin タブの非表示**  
**現状:** `app/(tabs)/_layout.tsx` で Admin が常に `href: '/admin'`。  
**必要なこと:** 本番では `isAdmin ? '/admin' : null` にして、一般ユーザーにはタブを出さない。

### 4. **キャンセル時の返金**  
**現状:** キャンセルは DB の `status` を `expired` にするだけ。  
「返金はサーバー側で処理」と表示しているが、**アプリ側やバックエンドで実際の SOL/SKR 返金トランザクション**がまだない。  
**必要なこと:**  
- バックエンド（Edge Function 等）で「キャンセル申請 → 運営が返金トランザクションを送る」か、  
- または「アプリ側で MWA を使ってユーザーに返金トランザクションを署名させる」フローを用意する。

---

## ⚠️ あるとよい対応（ストア審査・UX）

| 項目 | 内容 |
|------|------|
| **Explore タブ** | いまは Expo のサンプル文言のまま。WorldShot の説明・リンクに差し替えるか、タブを隠す。 |
| **プライバシーポリシー / 利用規約** | ストア提出用の URL を用意し、`app.json` やストアの説明欄に記載。 |
| **認証の永続化** | MWA の `authToken` を SecureStore 等に保存し、アプリ再起動後も「再接続」できるようにする。 |
| **エラー・オフライン** | ネットワークエラー・RPC 落ち時のメッセージとリトライ案内。 |
| **本番用 SKR Mint** | `constants/tokens.ts` の `SKR_MINT_ADDRESS` が本番の Seeker トークンか確認。 |

---

## やる順番の提案

1. **ウォレット接続を本物にする**  
   `index.tsx` の `connectWallet` を `connectWallet()`（solana-mwa）に差し替え、残高は `getSolBalance` / `getSkrBalance` で取得。
2. **開発ビルドで動作確認**  
   `eas build --profile development --platform android` でビルドし、実機で Phantom 等と接続・決済をテスト。
3. **本番用の定数・ネットワークに切り替え**  
   Mainnet（または指定 RPC）、本番エントリー料、本番 ADMIN/OPERATOR アドレス。
4. **Admin を管理者だけに表示**  
   `href: isAdmin ? '/admin' : null`。
5. **キャンセル返金**  
   バックエンド or アプリで返金トランザクションを実装。
6. **ストア提出用の情報をそろえる**  
   プライバシーポリシー、スクリーンショット、説明文、Seeker/Solana Mobile の審査要件確認。

---

## 一言で言うと

- **「ストアに出す」完成度は 55〜60%。**  
- **「本物のウォレット接続」と「本番ネットワーク・定数」を入れると 75〜80% まで一気に近づく。**  
- あとは返金フローとストア用の説明・ポリシーで、審査提出可能な状態に持っていける。

まずは **1. ウォレット接続を本物にする** から着手するのがおすすめです。
