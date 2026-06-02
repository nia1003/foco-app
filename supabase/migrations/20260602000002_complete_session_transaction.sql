CREATE OR REPLACE FUNCTION public.complete_focus_session_transaction(
  p_user_id uuid,
  p_pet_id uuid,
  p_task_id uuid,
  p_planned_duration int,
  p_actual_duration int,
  p_pause_count int,
  p_pause_total_sec int,
  p_left_app_count int,
  p_left_app_total_sec int,
  p_completed boolean,
  p_early_stop boolean,
  p_focus_type_result text,
  p_xp_earned int,
  p_quality_score int,
  p_started_at timestamptz,
  p_ended_at timestamptz,
  p_events jsonb,
  p_distraction_reasons text[],
  p_completion_percent int,
  p_mood_score int
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pet record;
  v_session_id uuid;
  v_new_xp int;
  v_new_level int;
  v_level_up boolean;
  v_xp_next_level int;
  v_level_thresholds int[] := ARRAY[0, 100, 250, 500, 900];
BEGIN
  SELECT xp, level
    INTO v_pet
    FROM public.pets
   WHERE id = p_pet_id
     AND owner_id = p_user_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected companion was not found. Please reload pets and try again.';
  END IF;

  INSERT INTO public.sessions (
    user_id,
    task_id,
    planned_duration,
    actual_duration,
    pause_count,
    pause_total_sec,
    left_app_count,
    left_app_total_sec,
    completed,
    early_stop,
    focus_type_result,
    xp_earned,
    quality_score,
    started_at,
    ended_at,
    events,
    distraction_reasons,
    completion_percent,
    mood_score
  )
  VALUES (
    p_user_id,
    p_task_id,
    p_planned_duration,
    p_actual_duration,
    p_pause_count,
    p_pause_total_sec,
    p_left_app_count,
    p_left_app_total_sec,
    p_completed,
    p_early_stop,
    p_focus_type_result,
    p_xp_earned,
    p_quality_score,
    p_started_at,
    p_ended_at,
    COALESCE(p_events, '[]'::jsonb),
    p_distraction_reasons,
    p_completion_percent,
    p_mood_score
  )
  RETURNING id INTO v_session_id;

  v_new_xp := v_pet.xp + p_xp_earned;

  SELECT LEAST(MAX(idx), 5)
    INTO v_new_level
    FROM generate_subscripts(v_level_thresholds, 1) AS idx
   WHERE v_new_xp >= v_level_thresholds[idx];

  v_level_up := v_new_level > v_pet.level;

  UPDATE public.pets
     SET xp = v_new_xp,
         level = v_new_level
   WHERE id = p_pet_id
     AND owner_id = p_user_id;

  IF p_task_id IS NOT NULL AND p_completed THEN
    UPDATE public.tasks
       SET status = 'done'
     WHERE id = p_task_id
       AND user_id = p_user_id;
  END IF;

  v_xp_next_level := CASE
    WHEN v_new_level < 5 THEN v_level_thresholds[v_new_level + 1]
    ELSE v_level_thresholds[5]
  END;

  RETURN jsonb_build_object(
    'session_id', v_session_id,
    'pet_id', p_pet_id,
    'xp_gained', p_xp_earned,
    'new_xp', v_new_xp,
    'new_level', v_new_level,
    'level_up', v_level_up,
    'focus_type', p_focus_type_result,
    'xp_next_level', v_xp_next_level,
    'quality_score', p_quality_score,
    'ended_at', p_ended_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.complete_focus_session_transaction(
  uuid, uuid, uuid, int, int, int, int, int, int, boolean, boolean, text, int, int, timestamptz, timestamptz, jsonb, text[], int, int
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.complete_focus_session_transaction(
  uuid, uuid, uuid, int, int, int, int, int, int, boolean, boolean, text, int, int, timestamptz, timestamptz, jsonb, text[], int, int
) TO service_role;
