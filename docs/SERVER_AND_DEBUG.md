# 無料サーバー運用・デバッグ観点チェックリスト

無料枠（Supabase 等）でパンクしないための工夫と、シニア目線の堅牢性・初心者つまずき対策のメモ。

---

## 1. サーバー負荷対策（今回の修正）

| 箇所 | 内容 |
|------|------|
| **checkExpiredBattles** | 取得件数に `.limit(50)` を付与。1回の実行で大量行を取得・更新しないようにし、複数回の起動で徐々に消化。 |
| **getMySearchingBattles** | `.limit(50)` を追加。自分バトル一覧の無制限取得を防止。 |
| **getMyActiveBattles** | `.limit(50)` を追加。同上。 |
| **Judge タブ** | `useFocusEffect` で getProfile を呼ぶ際、**8秒以内の再フォーカスでは再取得しない**ようにスロットル。タブ切り替えの連打で API が連打されないように。 |

その他、既存で `.limit(50)` が付いているクエリ（getActiveBattlesForVoting, getBattlesForJudge 等）はそのまま。

---

## 2. エラー・デバッグ観点（今回の修正）

| 観点 | 対応 |
|------|------|
| **Supabase 未設定** | `lib/supabase.ts` で `EXPO_PUBLIC_SUPABASE_URL` / `ANON_KEY` が空のとき、`__DEV__` でコンソールに警告。`isSupabaseConfigured` を export し、必要なら UI で「設定してください」を出せるように。 |
| **画像リサイズ失敗** | `lib/image-resize.ts` でタイムアウト（15秒）と try/catch を追加。タイムアウト・manipulate 失敗時は「写真の読み込みがタイムアウトしました」「写真の処理に失敗しました」など**初心者向けの一文**で throw。 |
| **Storage アップロード失敗** | `lib/supabase-storage.ts` で Supabase の error.message を解釈し、バケット未作成・ネットワーク・RLS 系は**日本語の分かりやすいメッセージ**に変換して throw。 |
| **Judge 一覧エラー** | 既存の `listLoadError` + `ErrorRetryBanner` で「ネットワークエラー」「再試行」を表示済み。 |

---

## 3. 初心者がつまづきやすいところ（今回の対応）

- **「何も表示されない / 失敗した」だけでは原因が分からない**  
  → 画像処理・アップロード・Storage で、**具体的に何をすればよいか分かる文言**に統一（別の写真を試す、ネットワーク確認、再起動など）。
- **.env を忘れて動かない**  
  → 開発時はコンソールに「EXPO_PUBLIC_* が未設定」と出るようにした。本番では `isSupabaseConfigured` で起動時チェックし、設定未完了なら説明画面を出すことも可能。
- **タブを何度も切り替えると重い・遅い**  
  → Judge のプロフィール取得を 8 秒スロットルして負荷を軽減。

---

## 4. 運用時の追加チェック（推奨）

- **Supabase 無料枠**: DB 500MB、Storage 1GB、帯域 2GB/月。写真は 1024px・JPEG 0.7 で軽量化済み。必要なら Storage のライフサイクル（古いオブジェクト削除）を検討。
- **RLS / ポリシー**: 本番では anon の INSERT/UPDATE を必要最小限にし、レート制限や abuse 対策（同一 IP の連続投稿制限など）を Edge Function や別サービスで検討。
- **ログ**: 本番では `console.error` を Sentry 等に送ると、パンク前の傾向（特定クエリの遅延、特定エラー増加）を把握しやすい。
- **ヘルスチェック**: 起動時や設定画面で `supabase.from('battles').select('id').limit(1)` など軽いクエリで接続確認し、失敗時は「サーバーに接続できません」を表示するのも有効。

---

## 5. ジャッジモードに表示される条件（参考）

- **優先順位**: (1) **他の人の写真のみ** → (2) 他の人 + 練習バトル → (3) 一人デモで自分作成分も含む。同時に審査している人がいると、他人の作品が優先して選ばれ、審査員が他人の写真を審査しやすくなる。
- **DB のバトル**は次のとき対象になる: `status` が **`active`** または **`searching`**、`photo_url` が null でない、`is_banned = false`（カラムがある場合）。
- **一人デモ**: (1)(2) で足りないときだけ、(3) で自分作成分も含めて取得する。

## 6. 変更ファイル一覧

- `lib/supabase-battles.ts` … checkExpiredBattles limit、getMySearchingBattles / getMyActiveBattles limit
- `lib/supabase.ts` … env 未設定時の警告、`isSupabaseConfigured`
- `lib/image-resize.ts` … タイムアウト、try/catch とメッセージ
- `lib/supabase-storage.ts` … アップロード失敗時のメッセージマッピング
- `app/(tabs)/judge.tsx` … useFocusEffect での getProfile スロットル
