-- battles_status_check で 'completed' / 'expired' を許可する（updateBattleResult 等で必要）
-- 既存制約を削除してから再作成。Supabase Dashboard > SQL Editor で実行してください。

ALTER TABLE public.battles
  DROP CONSTRAINT IF EXISTS battles_status_check;

ALTER TABLE public.battles
  ADD CONSTRAINT battles_status_check
  CHECK (status IN ('searching', 'active', 'completed', 'expired'));
