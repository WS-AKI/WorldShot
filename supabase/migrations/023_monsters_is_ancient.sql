-- Imprinting Hatch: veteran players can get "Ancient" flagged monsters (demo / Phase 2)
ALTER TABLE monsters
ADD COLUMN IF NOT EXISTS is_ancient BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN monsters.is_ancient IS 'True when hatched by a long-term user (e.g. registration_days >= USER_REGISTRATION_DAYS)';
