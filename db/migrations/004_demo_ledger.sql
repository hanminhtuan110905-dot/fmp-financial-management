-- Demo ledger. Apply once after 003_demo_auth.sql.
BEGIN;

CREATE TABLE ledger_accounts (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code VARCHAR(10) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  kind VARCHAR(10) NOT NULL CHECK (kind IN ('asset', 'equity', 'income', 'expense')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT ledger_accounts_code_not_blank CHECK (BTRIM(code) <> '')
);

CREATE TABLE journal_entries (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_type VARCHAR(30) NOT NULL,
  source_key VARCHAR(100) NOT NULL,
  branch_id BIGINT NOT NULL REFERENCES branches(id),
  period_id BIGINT NOT NULL REFERENCES accounting_periods(id),
  entry_date DATE NOT NULL,
  description VARCHAR(500) NOT NULL,
  created_by BIGINT REFERENCES app_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_txid BIGINT NOT NULL DEFAULT txid_current(),
  reversed_entry_id BIGINT UNIQUE REFERENCES journal_entries(id),
  CONSTRAINT journal_entries_unique_source UNIQUE (source_type, source_key),
  CONSTRAINT journal_entries_description_not_blank CHECK (BTRIM(description) <> '')
);

CREATE TABLE journal_lines (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  journal_id BIGINT NOT NULL REFERENCES journal_entries(id),
  account_id BIGINT NOT NULL REFERENCES ledger_accounts(id),
  debit BIGINT NOT NULL DEFAULT 0 CHECK (debit >= 0),
  credit BIGINT NOT NULL DEFAULT 0 CHECK (credit >= 0),
  CONSTRAINT journal_lines_one_side CHECK ((debit > 0 AND credit = 0) OR (credit > 0 AND debit = 0))
);
CREATE INDEX journal_lines_account_id_idx ON journal_lines(account_id);
CREATE INDEX journal_entries_branch_date_idx ON journal_entries(branch_id, entry_date);

CREATE FUNCTION guard_journal_line_insert() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM journal_entries WHERE id = NEW.journal_id AND created_txid = txid_current()) THEN
    RAISE EXCEPTION 'POSTED_LEDGER_IMMUTABLE' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER journal_line_same_transaction BEFORE INSERT ON journal_lines
  FOR EACH ROW EXECUTE FUNCTION guard_journal_line_insert();

-- Entry and lines must be written in the same transaction. Deferred validation
-- catches an incomplete or unbalanced journal even when SQL bypasses the API.
CREATE FUNCTION assert_balanced_journal() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE target_id BIGINT; line_count BIGINT; debits NUMERIC; credits NUMERIC;
BEGIN
  target_id := CASE WHEN TG_TABLE_NAME = 'journal_entries' THEN NEW.id ELSE NEW.journal_id END;
  SELECT COUNT(*), COALESCE(SUM(debit), 0), COALESCE(SUM(credit), 0)
    INTO line_count, debits, credits FROM journal_lines WHERE journal_id = target_id;
  IF line_count < 2 OR debits <> credits THEN
    RAISE EXCEPTION 'UNBALANCED_JOURNAL id=%', target_id USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER journal_entry_balanced AFTER INSERT ON journal_entries
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION assert_balanced_journal();
CREATE CONSTRAINT TRIGGER journal_line_balanced AFTER INSERT ON journal_lines
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION assert_balanced_journal();

CREATE FUNCTION protect_ledger_row() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'POSTED_LEDGER_IMMUTABLE' USING ERRCODE = '23514';
END $$;
CREATE TRIGGER journal_entries_immutable BEFORE UPDATE OR DELETE ON journal_entries
  FOR EACH ROW EXECUTE FUNCTION protect_ledger_row();
CREATE TRIGGER journal_lines_immutable BEFORE UPDATE OR DELETE ON journal_lines
  FOR EACH ROW EXECUTE FUNCTION protect_ledger_row();

-- FOR SHARE conflicts with closing the period via UPDATE. The API and seed
-- both lock this row before inserting the journal.
CREATE FUNCTION check_journal_period() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE period_row accounting_periods%ROWTYPE;
BEGIN
  SELECT * INTO period_row FROM accounting_periods WHERE id = NEW.period_id FOR SHARE;
  IF NOT FOUND OR period_row.status <> 'open'
      OR NEW.entry_date < period_row.start_date OR NEW.entry_date > period_row.end_date THEN
    RAISE EXCEPTION 'PERIOD_NOT_OPEN' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER journal_period_guard BEFORE INSERT ON journal_entries
  FOR EACH ROW EXECUTE FUNCTION check_journal_period();

COMMIT;
