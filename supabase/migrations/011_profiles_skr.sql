-- 運営ウォレット用: プロフィールに SKR 残高カラムを追加
-- 手数料（チーム作成費・バトル参加費）を運営アドレスの skr に加算するために使用

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS skr INTEGER NOT NULL DEFAULT 0;
