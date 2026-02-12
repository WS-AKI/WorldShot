-- 進化時間短縮（Time-Skip）用: BABY になった時刻と短縮分数
-- remaining_ms = (evolution_start_time + BASE_EVOLUTION_TIME_MS) - now() - (time_reduction_minutes * 60 * 1000)
ALTER TABLE monsters
ADD COLUMN IF NOT EXISTS evolution_start_time BIGINT,
ADD COLUMN IF NOT EXISTS time_reduction_minutes INTEGER NOT NULL DEFAULT 0;

COMMENT ON COLUMN monsters.evolution_start_time IS 'Timestamp (ms) when monster became BABY; used for evolution countdown';
COMMENT ON COLUMN monsters.time_reduction_minutes IS 'Minutes to subtract from evolution wait (battle +60, vote +10)';
