ALTER TABLE sessions ADD COLUMN IF NOT EXISTS pet_id uuid; ALTER TABLE sessions ADD COLUMN IF NOT EXISTS static_pet_id text;
