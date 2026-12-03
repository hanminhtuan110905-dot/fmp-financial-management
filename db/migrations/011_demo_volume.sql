ALTER TABLE demo_documents ADD COLUMN IF NOT EXISTS fixture_key text;
CREATE UNIQUE INDEX IF NOT EXISTS demo_documents_fixture_key ON demo_documents(fixture_key);
CREATE INDEX IF NOT EXISTS document_branch_state_id ON demo_documents(branch_id,state,id DESC);
CREATE INDEX IF NOT EXISTS document_history_time ON demo_history(document_id,created_at,id);
CREATE INDEX IF NOT EXISTS journal_lines_journal ON journal_lines(journal_id);
