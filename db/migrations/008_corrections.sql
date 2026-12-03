BEGIN;
ALTER TABLE demo_documents ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
CREATE TABLE IF NOT EXISTS demo_reversals (
 document_id bigint PRIMARY KEY REFERENCES demo_documents,
 reason text NOT NULL CHECK(length(trim(reason)) BETWEEN 1 AND 300),
 entry_date date NOT NULL,
 maker_id bigint NOT NULL REFERENCES app_users,
 checker_id bigint REFERENCES app_users,
 journal_id bigint UNIQUE REFERENCES journal_entries,
 CHECK(maker_id <> checker_id)
);
CREATE TABLE IF NOT EXISTS demo_history (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 document_id bigint REFERENCES demo_documents,
 actor bigint NOT NULL REFERENCES app_users,
 action text NOT NULL,
 details jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
