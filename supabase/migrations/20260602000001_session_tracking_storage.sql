-- Phase 2B: harden session tracking storage.
-- Existing session rows already store the Phase 2A summary columns and events
-- timeline, so this migration validates shape instead of adding derived data.

CREATE OR REPLACE FUNCTION public.is_valid_session_events(value jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN value IS NULL OR jsonb_typeof(value) <> 'array' THEN false
    ELSE NOT EXISTS (
      SELECT 1
      FROM jsonb_array_elements(value) AS item(event)
      WHERE
        jsonb_typeof(item.event) <> 'object'
        OR item.event->>'type' NOT IN ('pause', 'resume', 'left_app', 'returned')
        OR NOT (item.event ? 'at')
        OR jsonb_typeof(item.event->'at') <> 'number'
    )
  END;
$$;

UPDATE public.sessions
SET
  pause_count = COALESCE(pause_count, 0),
  pause_total_sec = COALESCE(pause_total_sec, 0),
  left_app_count = COALESCE(left_app_count, 0),
  left_app_total_sec = COALESCE(left_app_total_sec, 0),
  quality_score = COALESCE(quality_score, 0),
  events = COALESCE(events, '[]'::jsonb)
WHERE
  pause_count IS NULL
  OR pause_total_sec IS NULL
  OR left_app_count IS NULL
  OR left_app_total_sec IS NULL
  OR quality_score IS NULL
  OR events IS NULL;

ALTER TABLE public.sessions
  ALTER COLUMN pause_count SET DEFAULT 0,
  ALTER COLUMN pause_count SET NOT NULL,
  ALTER COLUMN pause_total_sec SET DEFAULT 0,
  ALTER COLUMN pause_total_sec SET NOT NULL,
  ALTER COLUMN left_app_count SET DEFAULT 0,
  ALTER COLUMN left_app_count SET NOT NULL,
  ALTER COLUMN left_app_total_sec SET DEFAULT 0,
  ALTER COLUMN left_app_total_sec SET NOT NULL,
  ALTER COLUMN quality_score SET DEFAULT 0,
  ALTER COLUMN quality_score SET NOT NULL,
  ALTER COLUMN events SET DEFAULT '[]'::jsonb,
  ALTER COLUMN events SET NOT NULL;

ALTER TABLE public.sessions
  DROP CONSTRAINT IF EXISTS sessions_tracking_metrics_check;

ALTER TABLE public.sessions
  ADD CONSTRAINT sessions_tracking_metrics_check
    CHECK (
      planned_duration > 0
      AND actual_duration >= 0
      AND pause_count >= 0
      AND pause_total_sec >= 0
      AND left_app_count >= 0
      AND left_app_total_sec >= 0
      AND quality_score BETWEEN 0 AND 100
      AND (completion_percent IS NULL OR completion_percent BETWEEN 0 AND 100)
      AND (mood_score IS NULL OR mood_score BETWEEN 1 AND 5)
    )
    NOT VALID;

ALTER TABLE public.sessions
  DROP CONSTRAINT IF EXISTS sessions_events_shape_check;

ALTER TABLE public.sessions
  ADD CONSTRAINT sessions_events_shape_check
    CHECK (public.is_valid_session_events(events))
    NOT VALID;

COMMENT ON COLUMN public.sessions.events IS
  'Focus session event timeline. Each item must include type pause/resume/left_app/returned and numeric at timestamp.';
COMMENT ON CONSTRAINT sessions_tracking_metrics_check ON public.sessions IS
  'Keeps Phase 2 session tracking summary values within valid numeric ranges.';
COMMENT ON CONSTRAINT sessions_events_shape_check ON public.sessions IS
  'Rejects arbitrary event JSON for new session rows while leaving existing rows unvalidated until cleanup.';
