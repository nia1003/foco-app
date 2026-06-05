-- Leaderboard RPC: focus-time ranking, mandatory participation, anonymous => 使用者 No.{rank}
-- Requires: 20260531120000_users_leaderboard.sql (users.leaderboard_* columns)

UPDATE public.users SET leaderboard_opt_in = true WHERE leaderboard_opt_in IS NOT TRUE;

CREATE OR REPLACE FUNCTION public.get_focus_leaderboard(p_period text DEFAULT 'week')
RETURNS TABLE (
  rank bigint,
  user_id uuid,
  display_name text,
  focus_seconds bigint,
  focus_minutes bigint,
  session_count bigint,
  is_anonymous boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH period_start AS (
    SELECT CASE
      WHEN lower(trim(coalesce(p_period, 'week'))) = 'day' THEN date_trunc('day', now())
      ELSE date_trunc('week', now())
    END AS ts
  ),
  agg AS (
    SELECT
      s.user_id,
      COALESCE(SUM(GREATEST(s.actual_duration, 0)), 0)::bigint AS focus_seconds,
      COUNT(*)::bigint AS session_count
    FROM public.sessions s
    CROSS JOIN period_start p
    WHERE s.completed = true
      AND s.ended_at IS NOT NULL
      AND s.ended_at >= p.ts
    GROUP BY s.user_id
    HAVING COUNT(*) > 0
  ),
  ranked AS (
    SELECT
      ROW_NUMBER() OVER (
        ORDER BY a.focus_seconds DESC, a.session_count DESC, a.user_id
      )::bigint AS rank,
      a.user_id,
      CASE
        WHEN NULLIF(trim(u.name), '') IS NOT NULL
          AND lower(trim(u.name)) NOT IN ('user', '使用者')
          THEN trim(u.name)
        WHEN u.email IS NOT NULL AND position('@' in u.email) > 0
          AND length(split_part(u.email, '@', 1)) > 0
          THEN split_part(u.email, '@', 1)
        ELSE 'User'
      END AS real_name,
      a.focus_seconds,
      (a.focus_seconds / 60)::bigint AS focus_minutes,
      a.session_count,
      COALESCE(u.leaderboard_anonymous, false) AS is_anonymous
    FROM agg a
    JOIN public.users u ON u.id = a.user_id
  )
  SELECT
    r.rank,
    r.user_id,
    CASE
      WHEN r.is_anonymous THEN 'User'
      ELSE r.real_name
    END AS display_name,
    r.focus_seconds,
    r.focus_minutes,
    r.session_count,
    r.is_anonymous
  FROM ranked r
  ORDER BY r.rank
  LIMIT 50;
$$;

REVOKE ALL ON FUNCTION public.get_focus_leaderboard(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_focus_leaderboard(text) TO authenticated;

DROP FUNCTION IF EXISTS public.leaderboard_resolve_display_name(uuid, text, boolean, text);
