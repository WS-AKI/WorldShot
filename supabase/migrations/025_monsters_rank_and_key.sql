-- Monsters: egg_rank / monster_key 追加
-- 1) egg_rank: ガチャ時に決定したランク（例: 'ur', 'sr', 'r', 'n'）
-- 2) monster_key: ランク×属性×ID を表すモンスター種族ID（例: 'ur_fire_01'）
-- 既存データに影響を与えないよう、どちらも NULL 許容で追加する。

ALTER TABLE public.monsters
ADD COLUMN IF NOT EXISTS egg_rank text,
ADD COLUMN IF NOT EXISTS monster_key text;

COMMENT ON COLUMN public.monsters.egg_rank IS 'Gacha rank: ur / sr / r / n (nullable for legacy rows)';
COMMENT ON COLUMN public.monsters.monster_key IS 'Monster species key (e.g. ur_fire_01), used to resolve local assets and names (nullable for legacy rows)';

