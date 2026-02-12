-- モンスターの「スタイル（個性）」: 見た目の方向性（将来の画像生成用）
-- 値: 'COOL' (デフォルト), 'CUTE', 'MYSTICAL'
ALTER TABLE monsters
ADD COLUMN IF NOT EXISTS style text NOT NULL DEFAULT 'COOL';

COMMENT ON COLUMN monsters.style IS 'Monster visual style: COOL, CUTE, or MYSTICAL (for future image generation)';
