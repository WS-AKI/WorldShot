-- battles に status カラムを追加（ジャッジ用: searching / active のバトルを取得するため）
-- Supabase Dashboard > SQL Editor で実行してください

ALTER TABLE public.battles
ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active'
CHECK (status IN ('searching', 'active', 'completed'));

-- 既存行: 結果がある場合は completed、なければ active
UPDATE public.battles SET status = 'completed' WHERE result IS NOT NULL;
UPDATE public.battles SET status = 'active' WHERE result IS NULL AND status = 'completed';

CREATE INDEX IF NOT EXISTS idx_battles_status ON public.battles (status);
