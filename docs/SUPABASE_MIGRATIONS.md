# Supabase マイグレーション実行手順（Admin 機能を動かす）

Admin タブの **KPI 表示**・**Fill with Bot**・**Generate Dummy Battles**・**Inject Dummy Votes** などを動かすには、Supabase に次のマイグレーションを適用してください。

## 一括実行（初回セットアップ向け）

**001〜019 を一度に適用したい場合**は、次のファイルを 1 回だけ SQL Editor に貼って「Run」で実行してください。

- **ファイル:** `supabase/run_all_migrations.sql`
- **手順:** Supabase Dashboard → SQL Editor → ファイルの内容をすべてコピー＆ペースト → Run

既に `battles` などを作成済みのプロジェクトでは、テーブルが二重に作られないよう `IF NOT EXISTS` で安全にスキップされます。既存データは残ります。

## 実行場所（個別に実行する場合）

- **Supabase Dashboard** → **SQL Editor** を開き、各ファイルの内容を **順番に** コピー＆ペーストして「Run」で実行します。

## 推奨実行順（ファイル名の番号順）

| 順番 | ファイル | 内容 |
|------|----------|------|
| 1 | `001_create_battles.sql` | バトルテーブル作成 |
| 2 | `002_add_status.sql` | status カラム追加 |
| 3 | `003_add_expired_status.sql` | expired ステータス対応 |
| 4 | `004_system_settings.sql` | メンテナンス用 system_settings テーブル |
| 5 | `005_admin_stats.sql` | 管理者用 KPI ビュー（admin_stats） |
| 6 | `006_votes_table.sql` | 投票テーブル（重複投票防止） |
| 7 | `007_admin_stats_skr.sql` | admin_stats に SKR 収益を追加 |
| 8 | `008_add_player2.sql` | 対戦相手用カラム |
| 9 | `009_profiles_teams.sql` | プロフィール・チームテーブル |
| 10 | `010_rls_teams_profiles_fix.sql` | RLS ポリシー |
| 11 | `011_profiles_skr.sql` | プロフィールに skr カラム |
| 12 | `012_profiles_stamina.sql` | スタミナ |
| 13 | `013_fix_battles_status_check.sql` | status 制約修正 |
| 14 | `014_teams_total_score.sql` | チームスコア |
| 15 | `015_battles_reports.sql` | 通報テーブル |
| 16 | `016_battles_tier_profiles_contribution.sql` | ティア・貢献度 |
| 17 | `017_monthly_themes.sql` | 月間テーマ |
| 18 | `018_battles_player2_photo.sql` | player2 写真 URL |
| 19 | `019_consolidated_schema.sql` | テーマ・battles 改修・reports 等のまとめ |
| 20 | `020_storage_battle_photos_policies.sql` | **Storage** バケット `battle-photos` のアップロード・読み取りポリシー |

## 写真アップロードで「アップロードの権限でエラー」が出る場合

アプリから写真をアップロードするには、**Storage** の RLS ポリシーが必要です。

**まず確認:** SQL Editor で `supabase/check_storage_setup.sql` を実行する。

- **1つ目の結果**が 0 行 → バケット `battle-photos` がまだない → Storage で New bucket 作成
- **2つ目の結果**が 0 行、または 3 本ない → ポリシーが足りない → `020_storage_battle_photos_policies.sql` を実行

**設定手順:**

1. **Supabase Dashboard** → **Storage** → **New bucket** でバケット名 `battle-photos` を作成し、**Public bucket** にチェックを入れて作成する。
2. **SQL Editor** で `020_storage_battle_photos_policies.sql` の内容を実行する。

これで anon ユーザーでもアップロード・公開URL取得ができるようになります。

## すでに battles を作成済みの場合

- 001 を飛ばし、002 から順に実行してください。
- **一括で試す場合:** `supabase/run_in_sql_editor.sql` に、system_settings・admin_stats・votes など主要な定義がまとまっています。001 で battles を作ったあと、このファイルを実行すると KPI や投票が動きやすくなります。

## メンテナンスモードで「schema cache」エラーが出る場合

`Error updating maintenance mode` や **`'system_settings' in the schema cache`** のようなメッセージは、次のどちらかです。

1. **system_settings テーブルがまだない**  
   → **004_system_settings.sql** を SQL Editor で実行する。
2. **Supabase のスキーマキャッシュが古い**  
   → Dashboard の **Settings** → **API** や **Database** を開き直す、または数分待ってからアプリを再試行する。PostgREST がスキーマを再読み込みすると解消することがあります。

## 注意

- 既存テーブルにカラムを追加する `ADD COLUMN IF NOT EXISTS` は、すでにカラムがある場合はスキップされます。
- アプリの `insertBattle` は `creator_address` を使います。`battles` に `creator_address` がない場合は、`ALTER TABLE public.battles ADD COLUMN IF NOT EXISTS creator_address TEXT;` を実行し、既存の `player_address` がある場合は `UPDATE public.battles SET creator_address = player_address WHERE creator_address IS NULL;` で揃えてください。
