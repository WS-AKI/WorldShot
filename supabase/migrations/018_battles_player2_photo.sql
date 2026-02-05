-- Bot参加時に対戦相手の写真URLを保存するため
ALTER TABLE public.battles
ADD COLUMN IF NOT EXISTS player2_photo_url TEXT;
