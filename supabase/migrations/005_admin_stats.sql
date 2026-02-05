-- 管理者用統計（総収益・総バトル数）
-- battles から集計するビュー。必要に応じて revenue テーブルを別途作成可能

-- 集計用ビュー: 総バトル数・進行中バトル数・収益目安（amount_sol 合計）
CREATE OR REPLACE VIEW public.admin_stats AS
SELECT
  (SELECT COUNT(*)::bigint FROM public.battles) AS total_battles,
  (SELECT COUNT(*)::bigint FROM public.battles WHERE status IN ('searching', 'active')) AS active_battles,
  (SELECT COALESCE(SUM(amount_sol), 0)::numeric FROM public.battles) AS total_revenue_sol;

-- ビューへのアクセス許可
GRANT SELECT ON public.admin_stats TO anon;
