BEGIN;
CREATE TABLE IF NOT EXISTS demo_holds (
 document_id bigint PRIMARY KEY REFERENCES demo_documents,
 approved_by bigint NOT NULL REFERENCES app_users,
 expires_at timestamptz NOT NULL,
 consumed_at timestamptz
);
COMMIT;
