-- スタミナ回復: 最終スタミナ更新時刻を追加（時間経過で自動回復計算に使う）
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS stamina_updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
