-- ログインボーナス用: 最終受け取り日（1日1回スタミナ回復・進化時間短縮）
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS last_daily_bonus_claimed_at DATE;

COMMENT ON COLUMN public.profiles.last_daily_bonus_claimed_at IS 'Last date (UTC date) when user claimed daily bonus (stamina refill + evolution time reduction)';
