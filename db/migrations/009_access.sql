BEGIN;
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS manages_users boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS access_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 actor bigint NOT NULL REFERENCES app_users,
 target bigint NOT NULL REFERENCES app_users,
 action text NOT NULL,
 occurred_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
