-- ジャッジ用: プロフィールにスタミナを追加（1ジャッジ = 1消費、最大25）
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS stamina INTEGER NOT NULL DEFAULT 25;
