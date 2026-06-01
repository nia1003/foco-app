-- Leaderboard preferences (UI / queries to be added later)
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS leaderboard_anonymous boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS leaderboard_opt_in boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS leaderboard_display_name text;

COMMENT ON COLUMN public.users.leaderboard_anonymous IS 'When true, show a pseudonym on daily/weekly leaderboards instead of display name.';
COMMENT ON COLUMN public.users.leaderboard_opt_in IS 'When false, exclude user from leaderboard rankings.';
COMMENT ON COLUMN public.users.leaderboard_display_name IS 'Optional public name for leaderboard; falls back to users.name when null and not anonymous.';
