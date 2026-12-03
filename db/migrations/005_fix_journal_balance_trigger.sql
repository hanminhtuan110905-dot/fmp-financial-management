-- Repair for installations that have already applied 004_demo_ledger.sql.
-- In PL/pgSQL, accessing a field absent from NEW can fail even inside CASE.
BEGIN;
CREATE OR REPLACE FUNCTION assert_balanced_journal() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE target_id BIGINT; line_count BIGINT; debits NUMERIC; credits NUMERIC;
BEGIN
  IF TG_TABLE_NAME = 'journal_entries' THEN
    target_id := NEW.id;
  ELSE
    target_id := NEW.journal_id;
  END IF;

  SELECT COUNT(*), COALESCE(SUM(debit), 0), COALESCE(SUM(credit), 0)
    INTO line_count, debits, credits FROM journal_lines WHERE journal_id = target_id;
  IF line_count < 2 OR debits <> credits THEN
    RAISE EXCEPTION 'UNBALANCED_JOURNAL id=%', target_id USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END $$;
COMMIT;
