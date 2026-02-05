# WorldShot プロジェクト - ジェミニ用コンテキスト

## 概要
- **アプリ名**: WorldShot
- **種別**: React Native (Expo) モバイルアプリ
- **主な機能**: 写真バトル（ユーザーが写真を投稿して投票で勝敗）、ジャッジ投票、チーム、プロフィール、運営Admin

## 技術スタック
- **フレームワーク**: Expo SDK 54, React 19, react-native 0.81
- **ルーティング**: expo-router (ファイルベース)
- **バックエンド**: Supabase (DB + Storage)
- **決済**: Solana (lib/solana-mwa.ts), アプリ内通貨 SKR
- **主要ライブラリ**: @supabase/supabase-js, expo-image-picker, expo-haptics, react-native-reanimated

## ディレクトリ構造
```
WorldShot/
├── app/
│   ├── _layout.tsx
│   └── (tabs)/
│       ├── _layout.tsx   # タブ: My Battle, Judge, Profile, Admin
│       ├── index.tsx     # My Battle（バトル作成・練習モード・結果）
│       ├── judge.tsx      # ジャッジ投票（スタミナ、SKR報酬、通報）
│       ├── profile.tsx   # プロフィール・チーム・履歴・Withdraw
│       ├── team.tsx       # チーム参加・脱退・一覧
│       ├── admin.tsx      # 運営: ダミー票・ダミーバトル・Fill Votes
│       ├── prize-history.tsx
│       └── explore.tsx
├── components/
│   ├── PracticeResultModal.tsx  # 勝敗結果モーダル（本番/練習）
│   └── VictoryOverlay.tsx        # 勝利時のみのオーバーレイ（カウントアップ・Haptics）
├── constants/
│   ├── admin.ts          # ADMIN_ADDRESS, OPERATOR_WALLET_ADDRESS
│   └── GameRules.ts     # TEAM_CREATION_FEE, BATTLE_ENTRY_FEE, WINNER_REWARD, VOTE_REWARD
├── contexts/
│   ├── wallet-context.tsx
│   ├── prize-history-context.tsx
│   └── system-settings-context.tsx
├── lib/
│   ├── supabase.ts
│   ├── supabase-battles.ts   # insertBattle, updateBattleResult, getBattlesForJudge, recordVote, recordReport, tier/contribution
│   ├── supabase-profiles.ts  # getProfile, upsertProfile, teams, leaveTeam, joinTeam, incrementProfileSkr, incrementTeamScore, stamina
│   ├── supabase-storage.ts   # 写真アップロード
│   ├── supabase-themes.ts    # getMonthlyTheme
│   └── solana-mwa.ts        # SOL 送金
└── supabase/migrations/     # 001〜017（battles, votes, profiles, teams, reports, tier, monthly_themes）
```

---

## 定数・設定

### constants/GameRules.ts
```ts
export const GAME_RULES = {
  TEAM_CREATION_FEE: 500,
  BATTLE_ENTRY_FEE: 100,
  WINNER_REWARD: 180,
  VOTE_REWARD: 1,
} as const;
```

### constants/admin.ts
```ts
export const ADMIN_ADDRESS = 'DqYK2V28zmRVYnDdxiy1Pv7B85zxdLMTRfksthFLaGPa';
export const OPERATOR_WALLET_ADDRESS = 'OperatorWallet_Dummy_SKR_Pool_Address';
```

---

## バトル・ステージ (app/(tabs)/index.tsx)
- **RATES**: STREET (0.01 SOL / 500 SKR), GALLERY (0.05 SOL / 2500 SKR), WORLD (0.20 SOL / 10000 SKR)
- 表示: WIN: XXX SKR (Potential), Salvage: YYY SKR（手数料はUIに出さない）
- **ティア**: street / gallery / premium → CONTRIBUTION_BY_TIER (10 / 20 / 30 pts)
- **練習モード**: 写真選択後 Supabase にアップロードせず、即 Battle in Progress。WIN DEMO / LOSE DEMO ボタンで結果表示（PracticeResultModal）
- **本番**: SOL または SKR 決済 → insertBattle → マッチング → 15票先取で終了。勝利時は VictoryOverlay、敗北時は PracticeResultModal

---

## 主要画面の役割
- **index (My Battle)**: ウォレット接続、今月のテーマ表示、バトル作成モーダル（カメラ/ギャラリー、EXIF必須）、練習モード、進行中バトル、結果（VictoryOverlay / PracticeResultModal）
- **judge**: 投票可能バトル一覧、2枚ペアで投票、スタミナ消費・1 SKR 報酬、チーム所属時はチームスコア+1、通報で report_count 増加・3回で is_banned
- **profile**: SKR 残高、Transaction History モーダル（DUMMY_TX_HISTORY）、チーム作成/参加/脱退、Withdraw（Beta 表示のみ）
- **admin**: ダミー票注入、Generate Dummy Battles、Fill to 14 Votes 等（開発用）

---

## DB 関連（Supabase）
- **battles**: creator_address, mode, photo_url, status (searching|active|completed|expired), tier, report_count, is_banned
- **profiles**: wallet_address, skr, stamina, team_id, team_contribution, rank
- **teams**: name, leader_address, total_score
- **votes**: battle_id, voter_address, chosen_battle_id 等
- **reports**: battle_id, reporter_address（通報履歴）
- **monthly_themes**: 今月のテーマ

---

## 注意事項（ジェミニへの依頼時に伝えるとよいこと）
1. 手数料はUIに「Fee」「Tax」「手数料」と出さない。表示は WIN / Salvage / Prize / Create: XXX SKR のみ。
2. 本番バトル勝利時は VictoryOverlay を表示し、敗北時は PracticeResultModal。
3. 練習モードはサーバーを使わずローカル完結。
4. 日本語で返答してほしい場合は「日本語で答えてください」と書く。
