# WorldShot - Solana Mobile / Seeker ストア出し完成度

## 総合評価: **約 80〜85%**（ハッカソン提出・ストア提出まであと少し）

本物のウォレット接続・ネットワーク切り替え・Admin 条件表示・**キャンセル時 SOL 返金**（MWA テスト用 + バックエンド API インターフェース）まで実装済み。  
残りは**本番定数への切り替え**と**ストア用ドキュメント**（プライバシーポリシー等）が中心です。

---

## 公式観点での自己評価（Monolith Hackathon の 3 基準）

公式は**点数表を公開していません**。以下は 3 つの審査軸に対する**自己評価**です。

| 審査軸 | 自己評価 | 根拠 |
|--------|----------|------|
| **Notable Solana Integration** | ◎ 強い | MWA でウォレット接続・SOL/SKR 送金・Airdrop。Mainnet/Devnet 切り替えと RPC 動的切り替え。オンチェーン残高・トランザクション署名まで実装。 |
| **Mobile-Focused Functionality** | ○ 十分 | 写真撮影・ギャラリー、カメラ/画像中心の UX。Haptic フィードバック、オフライン検知、オンボーディング。 |
| **Solana Mobile Stack Integration** | ◎ 強い | Mobile Wallet Adapter (authorize / signAndSendTransactions)、SMS 前提の開発ビルド。intentFilters・scheme 設定済み。 |

**まとめ:** 公式の「何点」は公表されていないため**点数は付けられません**が、3 軸いずれも**不足なし〜強い**と自己評価できる水準です。

---

## ✅ すでにできていること

| 項目 | 状態 |
|------|------|
| **本物のウォレット接続** | `index.tsx` で `connectWallet()`（solana-mwa）を呼び、SOL/SKR 残高を `getSolBalance` / `getSkrBalance` で取得・表示。 |
| **ネットワーク切り替え** | Mainnet-beta / Devnet を Developer Options で切り替え可能。RPC は環境変数または公式 RPC。デフォルトは Mainnet。Devnet 時は「Get Test SOL」・赤い警告バーあり。 |
| **MWA・決済** | `connectWallet` / `createAndSignTransaction`（SOL・SKR）実装済み。ネイティブビルド時のみ有効。 |
| **バトル作成** | 写真アップロード、SOL/SKR 決済、tier、貢献ポイント、Supabase 保存。 |
| **ジャッジ** | 投票、スタミナ、SKR 報酬、チームスコア加算。 |
| **プロフィール** | チーム参加・脱退、ランク、マッチング待ち一覧、Cancel Battle（DB 更新＋SOL 返金）、Developer Options（ネットワーク切替・切断＋再接続アラート・Get Test SOL）。 |
| **返金** | キャンセル時に refundSOL（バックエンド API または MWA テスト用）。USER_CANCELLED / INSUFFICIENT_BALANCE / NETWORK_TIMEOUT の個別エラー処理。 |
| **Admin** | 管理者アドレスで接続時のみタブ表示（`href: isAdmin ? '/admin' : null`）。Airdrop SKR、メンテナンスモード等。 |
| **Supabase** | battles, votes, profiles, teams, reports, monthly_themes、マイグレーション整備。 |
| **EAS・app.json** | development / preview / production、名前・スキーム・intentFilters・説明（Saga/Seeker 向け）設定済み。 |

---

## ❌ ストア出し前に必須の対応（残り）

### 1. **本番ネットワーク・定数への切り替え**  
**現状:** デフォルトは Mainnet だが、エントリー料・運営アドレスは Devnet/ハッカソン向けのまま。  
**必要なこと:**  
- 本番運用時は `constants/GameRules.ts` のエントリー料を本番値に（SOL: 0.01/0.05/0.1、SKR: 500/2500/5000 等）。  
- `constants/admin.ts` の `ADMIN_ADDRESS` / 運営ウォレットを本番用に。  
- 必要なら `EXPO_PUBLIC_SOLANA_RPC_MAINNET` で本番 RPC を指定。

### 2. **キャンセル時の返金**  
**現状:** SOL 返金は実装済み（`refundSOLViaBackend` または `refundSOLViaMWA`）。本番では `EXPO_PUBLIC_REFUND_API_URL` を設定しバックエンドに返金を依頼する運用にすること。

### 3. **ストア提出用の情報**  
**必要なこと:**  
- プライバシーポリシー・利用規約の URL を用意し、`app.json` やストア説明に記載。  
- スクリーンショット・説明文。Seeker / Solana dApp Store の審査要件の最終確認。

---

## ⚠️ あるとよい対応（ストア審査・UX）

| 項目 | 内容 |
|------|------|
| **Explore タブ** | いまは `href: null` で非表示。WorldShot 説明用に復活させるか、このままでも可。 |
| **認証の永続化** | MWA の `authToken` を SecureStore 等に保存し、アプリ再起動後も「再接続」できるようにする。 |
| **エラー・オフライン** | オフライン検知・OfflineBanner は実装済み。RPC 落ち時のメッセージ・リトライがあるとよりよい。 |
| **本番用 SKR Mint** | `constants/tokens.ts` の `SKR_MINT_ADDRESS` が本番の Seeker トークンか確認。 |

---

## やる順番の提案（ストア提出まで）

1. **本番定数に切り替える**  
   GameRules のエントリー料、ADMIN/OPERATOR アドレスを本番用に。必要なら RPC を本番用に設定。
2. **ストア提出用の情報をそろえる**  
   プライバシーポリシー・利用規約 URL、スクリーンショット、説明文。Seeker / Solana dApp Store の審査要件を最終確認。
4. **開発ビルドで本番ネットワーク動作確認**  
   `eas build --profile development --platform android` でビルドし、Mainnet（または指定 RPC）で接続・決済をテスト。

---

## 一言で言うと

- **公式の「何点」は公表されていないため点数は付けられないが、3 審査軸（Solana 連携・モバイル機能・SMS 利用）はいずれも不足なし〜強い水準。**
- **ストア出し完成度は 80〜85%。** ウォレット接続・ネットワーク切り替え・Admin 条件表示・返金フローまで済んでいる。
- **あとは本番定数・プライバシーポリシー等をそろえると、dApp Store 審査提出可能な状態になる。**
