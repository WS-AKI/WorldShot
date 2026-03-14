-- Migration 026: monsters に evolution_badges（進化バッジ）カラムを追加
-- バッジ種別: normal (STREET), silver (GALLERY), gold (MUSEUM)
-- 進化条件:
--   n → r : ANY バッジ合計 5 枚（デモ: 1 枚）
--   r → sr: 合計 8 枚、うち silver 以上 3 枚以上（デモ: 1 枚）
--   sr → ur: 合計 10 枚、うち gold 5 枚以上（デモ: 1 枚）

ALTER TABLE monsters
  ADD COLUMN IF NOT EXISTS evolution_badges jsonb NOT NULL DEFAULT '{"normal":0,"silver":0,"gold":0}'::jsonb;

COMMENT ON COLUMN monsters.evolution_badges IS
  'バトル参加で獲得した進化バッジ。{normal, silver, gold} の枚数を保持。進化完了またはリセット時に {"normal":0,"silver":0,"gold":0} にリセットされる。';
