-- ============================================================
-- 24時間経過した status: searching を status: expired にする
-- ============================================================
-- 1) 先に migrations/003_add_expired_status.sql を実行し、
--    status に 'expired' を許可しておいてください。
-- ============================================================

-- 単発実行用: 24時間経過した searching を expired に更新
UPDATE public.battles
SET status = 'expired'
WHERE status = 'searching'
  AND created_at < (NOW() - INTERVAL '24 hours');

-- ============================================================
-- Supabase で Cron のように定期実行する方法（pg_cron）
-- ============================================================
-- Dashboard > Database > Extensions で "pg_cron" を有効化してから、
-- SQL Editor で以下を実行してください。
-- ============================================================

-- 例: 1時間ごとに上記 UPDATE を実行
SELECT cron.schedule(
  'expire-searching-battles',  -- ジョブ名（任意）
  '0 * * * *',                 -- 毎時0分（cron 式: 分 時 日 月 曜日）
  $$
  UPDATE public.battles
  SET status = 'expired'
  WHERE status = 'searching'
    AND created_at < (NOW() - INTERVAL '24 hours');
  $$
);

-- 登録済みジョブの確認
-- SELECT * FROM cron.job;

-- ジョブの削除（必要な場合）
-- SELECT cron.unschedule('expire-searching-battles');
