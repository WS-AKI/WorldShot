-- status に 'expired' を追加（24時間経過した searching 用）
-- Supabase Dashboard > SQL Editor で実行してください

-- 既存の CHECK 制約を削除（PostgreSQL が付与した名前）
ALTER TABLE public.battles
  DROP CONSTRAINT IF EXISTS battles_status_check;

-- 'expired' を含む CHECK 制約を再作成
ALTER TABLE public.battles
  ADD CONSTRAINT battles_status_check
  CHECK (status IN ('searching', 'active', 'completed', 'expired'));
