-- チームとプロフィール（team_id 紐付け）
-- Supabase Dashboard > SQL Editor で実行してください

-- チームテーブル
CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  name TEXT NOT NULL,
  owner_address TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_teams_owner ON public.teams (owner_address);

-- プロフィールテーブル（ウォレット単位、team_id でチーム所属）
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  wallet_address TEXT NOT NULL UNIQUE,
  team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  total_battles INTEGER NOT NULL DEFAULT 0,
  wins INTEGER NOT NULL DEFAULT 0,
  rank TEXT NOT NULL DEFAULT 'OBSERVER' CHECK (rank IN ('OBSERVER', 'STREET', 'STUDIO', 'GALLERY', 'ICON'))
);

CREATE INDEX IF NOT EXISTS idx_profiles_wallet ON public.profiles (wallet_address);
CREATE INDEX IF NOT EXISTS idx_profiles_team ON public.profiles (team_id);

-- updated_at トリガー
DROP TRIGGER IF EXISTS profiles_updated_at ON public.profiles;
CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- RLS
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow anon read teams" ON public.teams FOR SELECT TO anon USING (true);
CREATE POLICY "Allow anon insert teams" ON public.teams FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Allow anon update teams" ON public.teams FOR UPDATE TO anon USING (true) WITH CHECK (true);

CREATE POLICY "Allow anon read profiles" ON public.profiles FOR SELECT TO anon USING (true);
CREATE POLICY "Allow anon insert profiles" ON public.profiles FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Allow anon update profiles" ON public.profiles FOR UPDATE TO anon USING (true) WITH CHECK (true);
