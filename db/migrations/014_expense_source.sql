ALTER TABLE demo_documents ADD COLUMN source_account text NOT NULL DEFAULT '112',
  ADD CONSTRAINT valid_document_source CHECK (source_account = '112' OR (kind = 'expense' AND source_account = '111'));
