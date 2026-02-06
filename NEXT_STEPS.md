# WorldShot — 次にやること

## いまの状態

- アプリは **約 80〜85% 完成**（ストア提出まであと少し）
- ウォレット接続・バトル・ジャッジ・Admin・返金まで実装済み

---

## パターン別：次にやること

### A. まずアプリを動かして試したい

1. **ターミナルで起動**
   ```bash
   cd /Users/jirapornkahaloon/WorldShot
   npx expo start
   ```
2. **w** でブラウザ / **i** で iOS / **a** で Android
3. **注意:** 本物のウォレット連携（Phantom 等）は **Expo Go では動きません**。Saga/Seeker 実機で試すには **Development Build**（下記 D）が必要です。
4. **練習モード**ならウォレット未接続でも、Judge やバトル結果の体験はできます。

---

### B. ハッカソン審査・3分デモをやりたい

1. ウォレットを **Devnet** にしておく（Phantom: 設定 → 開発者設定）
2. README の「審査用デモ：3分でできる手順」に沿って操作
3. 審査員に SKR を渡す場合: 管理者で接続 → **Admin** タブ → Airdrop SKR で審査員アドレスに送付
4. `.env` に `EXPO_PUBLIC_ADMIN_ADDRESS=あなたのDevnetアドレス` を設定（Admin タブ表示用）

---

### C. 本番（Mainnet）で運用したい

1. **本番定数に切り替え**
   - `constants/GameRules.ts` … エントリー料を本番の SOL/SKR に
   - `constants/admin.ts` … `ADMIN_ADDRESS` / 運営ウォレットを本番用に
   - 必要なら `.env` の `EXPO_PUBLIC_SOLANA_RPC_MAINNET` を設定
2. **返金**
   - 本番では `EXPO_PUBLIC_REFUND_API_URL` を設定し、バックエンドに返金を依頼する運用にする（`docs/STORE_READINESS.md` 参照）
3. **開発ビルドで動作確認**
   - `eas build --profile development --platform android` でビルドし、Mainnet で接続・決済をテスト

---

### D. ストア（Seeker / dApp Store）に出したい

1. **C の本番定数・返金**を済ませる
2. **ストア提出用の情報をそろえる**
   - プライバシーポリシー・利用規約の **URL**
   - スクリーンショット・説明文
   - Seeker / Solana dApp Store の審査要件を最終確認
3. **Development Build で実機テスト**
   - `npx eas build --profile development --platform android`
   - 生成 APK を端末にインストール → `npx expo start --dev-client` で接続

---

## おすすめの順番（迷ったら）

| やりたいこと           | 次にやること |
|------------------------|-------------|
| とりあえず触りたい     | **A** → 起動して練習モードで体験 |
| 審査・デモがある       | **B** → README の 3 分デモ手順を実施 |
| 本番で使いたい         | **C** → 定数・返金・RPC を本番用に |
| ストアに出す           | **C** → **D** → 定数＋提出用資料＋実機テスト |

---

詳細は `README.md` と `docs/STORE_READINESS.md` を参照してください。
