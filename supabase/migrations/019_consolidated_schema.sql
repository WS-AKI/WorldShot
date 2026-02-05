-- ==========================================
-- 1. テーマ管理テーブル（monthly_themes）
-- アプリは year_month（'YYYY-MM'）で取得するためこの形に統一
-- ==========================================

DROP TABLE IF EXISTS public.monthly_themes;

CREATE TABLE public.monthly_themes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  year_month TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_monthly_themes_year_month ON public.monthly_themes (year_month);
ALTER TABLE public.monthly_themes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow anon read monthly_themes" ON public.monthly_themes FOR SELECT TO anon USING (true);

-- 12ヶ月分のテーマ（2026年で登録。アプリは現在年月 'YYYY-MM' で取得）
INSERT INTO public.monthly_themes (year_month, title, description) VALUES
  ('2026-01', 'My Essentials', 'Daily items, What''s in my bag, Gadgets, Fashion'),
  ('2026-02', 'Sweet Treats', 'Desserts, Chocolate, Fruit, Cafe sweets'),
  ('2026-03', 'Street Snap', 'City vibe, Architecture, Roads, Cool angle'),
  ('2026-04', 'Cutest Things', 'Pets, Animals, Plushies, Small objects'),
  ('2026-05', 'Green Life', 'Houseplants, Flowers, Nature, Park'),
  ('2026-06', 'Coffee & Tea', 'Cafe vibe, Latte art, Mugs, Relax time'),
  ('2026-07', 'Sky High', 'Blue sky, Clouds, Sunset, Window view'),
  ('2026-08', 'Refreshing', 'Cold drinks, Water, Splash, Glass'),
  ('2026-09', 'Monochrome', 'Black & White, Minimalist, Shadows, Cool'),
  ('2026-10', 'Lights & Neon', 'Night view, Street lights, Candle, Glow'),
  ('2026-11', 'Kicks & Steps', 'Shoes, Stairs, Walking, Street fashion'),
  ('2026-12', 'Delicious', 'Best meal, Lunch, Dinner, Cooking')
ON CONFLICT (year_month) DO UPDATE
SET title = EXCLUDED.title, description = EXCLUDED.description;


-- ==========================================
-- 2. Battles（バトル）テーブルの改修
-- ==========================================

ALTER TABLE public.battles DROP CONSTRAINT IF EXISTS battles_status_check;
ALTER TABLE public.battles ADD CONSTRAINT battles_status_check
  CHECK (status IN ('searching', 'active', 'completed', 'expired'));

ALTER TABLE public.battles ADD COLUMN IF NOT EXISTS report_count INTEGER DEFAULT 0;
ALTER TABLE public.battles ADD COLUMN IF NOT EXISTS is_banned BOOLEAN DEFAULT FALSE;
ALTER TABLE public.battles ADD COLUMN IF NOT EXISTS tier TEXT DEFAULT 'street';

-- 対戦相手（Player 2）用カラム（Fill with Bot 等で使用）
ALTER TABLE public.battles
  ADD COLUMN IF NOT EXISTS player2_photo_url TEXT,
  ADD COLUMN IF NOT EXISTS player2_address TEXT;


-- ==========================================
-- 3. Teams & Profiles（スコア・貢献度）
-- ==========================================

ALTER TABLE public.teams ADD COLUMN IF NOT EXISTS total_score INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_teams_total_score ON public.teams (total_score DESC);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS team_contribution INTEGER DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_profiles_team_contribution ON public.profiles (team_contribution DESC);


-- ==========================================
-- 4. 通報システム用テーブル（battle_reports）
-- ※アプリの recordReport は "reports" テーブル＋reporter_address を使う場合あり。要確認。
-- ==========================================

CREATE TABLE IF NOT EXISTS public.battle_reports (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  battle_id UUID REFERENCES public.battles(id) NOT NULL,
  reporter_id UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(battle_id, reporter_id)
);


-- ==========================================
-- 5. 仕上げ
-- ==========================================

NOTIFY pgrst, 'reload schema';
