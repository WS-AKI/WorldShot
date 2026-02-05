-- バトルに player2_address を追加（対戦相手が決まった場合）
-- player_address = player1, player2_address = player2 として「自分が参加しているバトル」を player1 OR player2 で取得可能に

ALTER TABLE public.battles
ADD COLUMN IF NOT EXISTS player2_address TEXT;

CREATE INDEX IF NOT EXISTS idx_battles_player2 ON public.battles (player2_address);
