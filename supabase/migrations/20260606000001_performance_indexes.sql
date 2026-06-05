-- Performance indexes for common query patterns
-- sessions: user_id + ended_at are the two most frequent filter/sort columns
CREATE INDEX IF NOT EXISTS idx_sessions_user_id
  ON sessions (user_id);

CREATE INDEX IF NOT EXISTS idx_sessions_user_ended
  ON sessions (user_id, ended_at DESC);

-- tasks: user_id filter on task lists
CREATE INDEX IF NOT EXISTS idx_tasks_user_id
  ON tasks (user_id);

-- pets: owner lookup
CREATE INDEX IF NOT EXISTS idx_pets_owner_id
  ON pets (owner_id);
