-- チームの合計スコア（ジャッジ投票などメンバー活動で加算）
-- Supabase Dashboard > SQL Editor で実行してください

ALTER TABLE public.teams
  ADD COLUMN IF NOT EXISTS total_score INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_teams_total_score ON public.teams (total_score DESC);
