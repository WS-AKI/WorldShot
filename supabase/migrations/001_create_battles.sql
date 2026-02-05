-- WorldShot: バトルテーブル
-- Supabase Dashboard > SQL Editor で実行してください

-- バトル記録
CREATE TABLE IF NOT EXISTS public.battles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- プレイヤー・モード
  player_address TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('STREET', 'GALLERY', 'MUSEUM')),
  amount_sol NUMERIC NOT NULL,

  -- 写真（Supabase Storage の公開 URL）
  photo_url TEXT NOT NULL,

  -- オンチェーン
  tx_signature TEXT,

  -- 結果（バトル終了時に更新）
  result TEXT CHECK (result IN ('WIN', 'LOSE')),
  my_votes INTEGER DEFAULT 0,
  opp_votes INTEGER DEFAULT 0
);

-- インデックス
CREATE INDEX IF NOT EXISTS idx_battles_player ON public.battles (player_address);
CREATE INDEX IF NOT EXISTS idx_battles_created ON public.battles (created_at DESC);

-- RLS: anon で読み書き許可（必要に応じて制限してください）
ALTER TABLE public.battles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow anon read battles"
  ON public.battles FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Allow anon insert battles"
  ON public.battles FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Allow anon update battles"
  ON public.battles FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

-- updated_at 自動更新
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS battles_updated_at ON public.battles;
CREATE TRIGGER battles_updated_at
  BEFORE UPDATE ON public.battles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
