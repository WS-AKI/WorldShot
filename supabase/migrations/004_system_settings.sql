-- システム設定（メンテナンス・強制アップデート）
-- Supabase Dashboard > SQL Editor で実行

CREATE TABLE IF NOT EXISTS public.system_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  is_maintenance_mode BOOLEAN NOT NULL DEFAULT false,
  min_app_version TEXT NOT NULL DEFAULT '1.0.0',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.system_settings (id, is_maintenance_mode, min_app_version)
VALUES ('default', false, '1.0.0')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- 読み取り: 全ユーザー許可
CREATE POLICY "Allow anon read system_settings"
  ON public.system_settings FOR SELECT
  TO anon
  USING (true);

-- 書き込み: anon 許可（※管理者判定はアプリ側で実施。本番では Edge Function 等でアドレス検証を推奨）
CREATE POLICY "Allow anon update system_settings"
  ON public.system_settings FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_system_settings_id ON public.system_settings (id);
