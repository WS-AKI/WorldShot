-- 不適切コンテンツ通報: battles に report_count / is_banned、reports テーブル作成
-- Supabase Dashboard > SQL Editor で実行してください

-- battles に通報数とBANフラグを追加
ALTER TABLE public.battles
  ADD COLUMN IF NOT EXISTS report_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.battles
  ADD COLUMN IF NOT EXISTS is_banned BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_battles_is_banned ON public.battles (is_banned) WHERE is_banned = FALSE;

-- 通報記録（重複通報防止）
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  battle_id UUID NOT NULL REFERENCES public.battles(id) ON DELETE CASCADE,
  reporter_address TEXT NOT NULL,
  UNIQUE(battle_id, reporter_address)
);

CREATE INDEX IF NOT EXISTS idx_reports_battle ON public.reports (battle_id);
CREATE INDEX IF NOT EXISTS idx_reports_reporter ON public.reports (reporter_address);

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow anon read reports" ON public.reports FOR SELECT TO anon USING (true);
CREATE POLICY "Allow anon insert reports" ON public.reports FOR INSERT TO anon WITH CHECK (true);
