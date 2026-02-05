-- 今月のテーマ（月ごとの title / description）
-- Supabase Dashboard > SQL Editor で実行してください

CREATE TABLE IF NOT EXISTS public.monthly_themes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  year_month TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT
);

CREATE INDEX IF NOT EXISTS idx_monthly_themes_year_month ON public.monthly_themes (year_month);

ALTER TABLE public.monthly_themes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow anon read monthly_themes" ON public.monthly_themes FOR SELECT TO anon USING (true);

-- サンプル: 2026年1月のテーマ（任意で INSERT）
-- INSERT INTO public.monthly_themes (year_month, title, description) VALUES ('2026-01', 'Shadows', '光と影のコントラストを活かした写真を撮ろう');
