-- RLS: チーム作成・プロフィール更新の権限修正（開発用に広めに許可）
-- Supabase Dashboard > SQL Editor で実行するか、supabase db push で適用

-- teams テーブル: 全ロールで INSERT を許可（anon 以外のクライアント対応）
DROP POLICY IF EXISTS "Enable insert for all users" ON public.teams;
CREATE POLICY "Enable insert for all users" ON public.teams
  FOR INSERT
  WITH CHECK (true);

-- profiles テーブル: 全ロールで UPDATE を許可（チーム加入時の team_id 更新用）
DROP POLICY IF EXISTS "Enable update for users based on wallet" ON public.profiles;
CREATE POLICY "Enable update for users based on wallet" ON public.profiles
  FOR UPDATE
  USING (true)
  WITH CHECK (true);
