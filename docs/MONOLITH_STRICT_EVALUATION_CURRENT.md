# モノリスハッカソン用・厳格評価（現行コードベース）

**実施日:** 2026年2月  
**目的:** コンポーザー落ち後の現状コードを確認し、審査員・投資家目線で厳しく評価する。

---

## 採点基準（公式・各25%）

| 軸 | 重み | 問い |
|----|------|------|
| **STICKINESS & PMF** | 25% | 習慣化・日次エンゲージメントを生むか？ |
| **USER EXPERIENCE** | 25% | 直感的で仕上がっていて、使っていて楽しいか？ |
| **INNOVATION / X-FACTOR** | 25% | 新しさ・創造性・差別化はあるか？ |
| **PRESENTATION & DEMO QUALITY** | 25% | アイデアとデモの見せ方は明確か？ |

---

## 現状コードで確認した事実

### 実装済み（強み）

| 項目 | 状態 | 備考 |
|------|------|------|
| マッチング（DB連携） | ✅ | `getOneSearchingBattleForMatchmaking` → 見つかれば `updateBattleWithPlayer2` でリアル対戦、なければ `fillBattleWithBot` |
| 相手写真の表示 | ✅ | リアルマッチ時は相手の `photo_url`、Bot 時は `BOT_OPPONENT_PHOTO_URL` |
| Judge / Profile のデザイン統一 | ✅ | `Screen`・`GlassCard`・`NeonButton`・`constants/design` を使用 |
| 決済失敗の Toast 化 | ✅ | index の catch は `toast.show(...)` でユーザー向けメッセージ |
| オンボーディング・EmptyState・スケルトン・SkrEarnedPop・LiveTicker | ✅ | ドキュメントどおり実装済み |
| useFocusEffect でバトル結果同期 | ✅ | `getBattleStatus` で `completed` 時に DB の my_votes/opp_votes を反映 |
| プライバシーポリシー | ✅ | `docs/PRIVACY_POLICY.md` あり。README にリンク記載 |
| README 3分デモ・Admin Airdrop 手順 | ✅ | 明記済み |

---

## 厳格評価：残っている問題

### 致命的に響く可能性

#### 1. バトル中の投票が「本物のジャッジ」と連動していない

| 現状（コード） | 審査で突かれやすい点 |
|----------------|------------------------|
| `index.tsx` 233–242 行目: **setInterval で 0.8 秒ごとに `Math.random() > 0.5` で myVotes/oppVotes をランダム加算**。15 に達したら `finishBattle()`。 | 「ジャッジの投票で勝敗が決まる」と説明しながら、**実際の勝敗はクライアント側の乱数**。Judge タブで他ユーザーが投票しても、そのバトルのスコアには反映されない。 |
| `updateBattleResult` には **シミュレーションで出した myVotes/oppVotes** が渡され、DB に保存される。 | 「Notable Solana Integration」は満たしていても、「**プロダクトの一貫性（ジャッジ＝勝敗決定）**」で減点されうる。 |

**影響:** ピッチで「ジャッジの投票で勝敗」と言うと、審査員が「投票はどこで反映されてる？」と聞いたときに説明が難しくなる。  
**推奨:**  
- 最低限: デモ・ピッチで「**バトル中のスコアはデモ用にシミュレーション。Judge タブの投票は SKR 報酬・他バトル用。本番ではジャッジ投票とバトル結果を連携予定**」と一言添える。  
- 理想: バトル画面で `getBattleStatus` をポーリングし、DB の `my_votes` / `opp_votes`（votes 集計）を表示し、先に 15 に達した方で勝敗確定するようにする。

---

#### 2. index.tsx の未使用コード（DEMO_IMAGES）

| 場所 | 内容 |
|------|------|
| `app/(tabs)/index.tsx` 61–67 行目 | `DEMO_IMAGES` が定義されているが、**ファイル内で参照されていない**（Judge の `DEMO_IMAGES` とは別）。 |

**影響:** コードレビューで「未使用の残骸」と映る。  
**推奨:** 未使用の `DEMO_IMAGES` を削除する。

---

### 優勝を狙うなら解消したい（差がつくポイント）

#### 3. Alert.alert の多用

| 画面 | 用途 | 現状 |
|------|------|------|
| profile.tsx | チーム脱退確認・エラー等 | `Alert.alert`（217, 358 行付近） |
| judge.tsx | 報告等 | `Alert.alert`（374 行付近） |
| admin.tsx | Airdrop・Treasury 確認・エラー | 複数箇所で `Alert.alert` |
| team.tsx | チーム作成・参加・脱退の結果・エラー | ほぼすべて `Alert.alert`（日本語ハードコードあり） |

**影響:** 「エラー体験を Toast で統一」と再評価 doc に書いてあるが、**Profile / Judge / Admin / Team ではまだ Alert が残っている**。世界観の一貫性でやや弱い。  
**推奨:** 確認必須（例: 脱退してよいいか）は Alert のままでも可。**結果通知・エラー**は Toast または共通モーダルに寄せ、team の日本語メッセージは locale キーに移す。

---

#### 4. console の残存

| 場所 | 内容 |
|------|------|
| profile.tsx 441 行付近 | `console.error(e)` が **__DEV__ でラップされていない** |
| supabase-battles.ts | `console.error` が複数（getVotedBattleIds, getBattlesForJudge, getActiveBattlesForVoting, fillBattleWithBot 等）。本番でも出る。 |

**影響:** 審査でコードを見られたときに「ログだしすぎ」と映る可能性。  
**推奨:** 本番で出したくないものは `if (__DEV__) console.error(...)` に統一。必須のエラーは最小限に。

---

#### 5. GameRules の二重定義

| 場所 | 用途 |
|------|------|
| `constants/GameRules.ts` | profile.tsx, team.tsx が `GAME_RULES` を import |
| `src/constants/GameRules.ts` | `useGameConfig.ts` が参照。テストは `src/constants/GameRules` を import |

**影響:** どちらが正なのか分かりにくく、将来の不整合の元。  
**推奨:** 参照を 1 か所に統一（例: すべて `constants/GameRules` から読む）し、`src/constants/GameRules` は再エクスポートまたは削除。

---

#### 6. OPERATOR_WALLET_ADDRESS がダミーのまま

| 場所 | 内容 |
|------|------|
| `constants/admin.ts` 14 行目 | `OPERATOR_WALLET_ADDRESS = 'OperatorWallet_Dummy_SKR_Pool_Address'` |

**影響:** 審査で「運営プールは？」と聞かれたときに「ダミーでデモ用」と説明できるが、**README やピッチに一言あると安全**。  
**推奨:** README の「Devnet・仮想トークン」に「手数料プールはデモ用ダミーアドレス」と追記。

---

### あると「きちんしてる」と映る（時間次第）

#### 7. テストが Critical path をカバーしていない

- 現状: ErrorRetryBanner, OnboardingScreen, GameRules, design 等のユニットテストのみ。
- ウォレット接続 → エントリー → マッチング → 結果表示 の **1 本でも integration / E2E** があると「品質をテストで担保」と書ける。

#### 8. team.tsx の日本語ハードコード

- 「エラー」「ウォレットを接続してください」「チーム名を入力してください」等がそのまま。多言語対応アプリとして **locale キーに移す**と一貫する。

#### 9. ファイルサイズ・複雑さ（Composer 落ちの一因の可能性）

- `profile.tsx` 約 1220 行、`judge.tsx` 約 979 行、`index.tsx` 約 953 行。
- 一ファイルが長く、状態も多いため、**大きなリファクタを Composer で一気にやるとタイムアウトやメモリで落ちる**可能性がある。
- 今後の変更は **小さな単位で分割**（例: 1 コンポーネントずつ切り出し）すると安全。

---

## 公式4軸での厳しめ採点（現状）

| 軸 | 厳しめ評価 | 理由 |
|----|------------|------|
| **STICKINESS & PMF** | 20〜22/25 | スタミナ・ランク・SKR・オンボーディング・LiveTicker で「またやりたい」設計はある。ただし **バトル勝敗がジャッジと連動していない**ため、「習慣の核」の説得力がやや弱い。 |
| **USER EXPERIENCE** | 21〜23/25 | デザイン統一・Toast・スケルトン・EmptyState・オンボーディングは良い。Alert 残存と team のハードコードで少しだけ完成度が落ちる。 |
| **INNOVATION / X-FACTOR** | 21〜23/25 | 写真バトル×ジャッジ×SKR×MWA の組み合わせは差別化されている。経済圏の可視化（SKR エフェクト・LiveTicker）も独自性あり。**投票と勝敗の連携**があればさらに説得力が増す。 |
| **PRESENTATION & DEMO** | 20〜22/25 | README・3分デモ・Airdrop 手順・プライバシーポリシーは整っている。**「バトルスコアはデモ用シミュレーション」を明示**すると審査員の誤解を防げる。 |

**合計（厳しめ）:** **82〜90 / 100**  
→ 入賞〜優勝圏は狙える。**「ジャッジ投票とバトル勝敗の関係」を説明できるようにする**（実装 or デモ時の一言）と、優勝可能性がさらに上がる。

---

## 提出前チェックリスト（厳格版）

- [ ] **デモ・ピッチ**で「バトル中のスコアはデモ用シミュレーション。Judge の投票は SKR 報酬・他バトル用」と一言説明できる（または実装でジャッジ連動を用意する）
- [ ] index.tsx の **未使用 DEMO_IMAGES** を削除した
- [ ] **Alert** は「確認必須」以外は Toast/モーダルに寄せ、**team.tsx の日本語**は locale 化した（時間があれば）
- [ ] **console** は本番で不要なものを `__DEV__` でラップした
- [ ] **GameRules** 参照を 1 か所に統一した（時間があれば）
- [ ] README に「**手数料プールはデモ用ダミー**」を追記した（任意）
- [ ] デモ動画で「接続 → エントリー → マッチング → Judge → Profile」が一通り映っている
- [ ] 審査用 3 分デモリンクを提出フォームやピッチに明記した

---

## まとめ

- **マッチング**は **DB 連携（リアル or Bot）** で実装済み。**相手写真**も正しく表示されている。
- **バトル中の投票**は **クライアント側の乱数シミュレーション**のまま。Judge タブの投票は DB に記録されるが、**そのバトルの my_votes/opp_votes には反映されない**。ここが審査で突かれやすい最大のポイント。
- デザイン統一・Toast・オンボーディング・経済圏演出は再評価 doc どおりで、**UX と見せ方は十分仕上がっている**。
- 未使用定数・Alert 残存・console・二重定義は **小〜中程度のポリッシュ**。Composer で落ちた場合は **大きなファイルの一括編集を避け、小さな変更に分ける**と安全。

以上を踏まえ、**モノリスハッカソン向けには「優勝を狙えるが、ジャッジと勝敗の関係を説明 or 実装で揃えるとより安心」**という厳しめ評価とする。
