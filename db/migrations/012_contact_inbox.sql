ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS handled_at timestamptz;
ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS handled_by bigint REFERENCES app_users;
