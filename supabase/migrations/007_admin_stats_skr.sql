-- admin_stats に total_revenue_skr を追加（battles に amount_skr が無ければ追加）

ALTER TABLE public.battles
ADD COLUMN IF NOT EXISTS amount_skr NUMERIC NOT NULL DEFAULT 0;

DROP VIEW IF EXISTS public.admin_stats;

CREATE OR REPLACE VIEW public.admin_stats AS
SELECT
  (SELECT COUNT(*)::bigint FROM public.battles) AS total_battles,
  (SELECT COUNT(*)::bigint FROM public.battles WHERE status IN ('searching', 'active')) AS active_battles,
  (SELECT COALESCE(SUM(amount_sol), 0)::numeric FROM public.battles) AS total_revenue_sol,
  (SELECT COALESCE(SUM(amount_skr), 0)::numeric FROM public.battles) AS total_revenue_skr;

GRANT SELECT ON public.admin_stats TO anon;
