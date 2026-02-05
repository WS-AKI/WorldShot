-- バトル Tier とプロフィール貢献度（世界規模・貢献度重視）
-- Supabase Dashboard > SQL Editor で実行してください

-- battles に tier を追加（street / gallery / premium）
ALTER TABLE public.battles
  ADD COLUMN IF NOT EXISTS tier TEXT NOT NULL DEFAULT 'street'
  CHECK (tier IN ('street', 'gallery', 'premium'));

-- profiles に team_contribution を追加（個人のチーム貢献ポイント累計）
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS team_contribution INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_battles_tier ON public.battles (tier);
