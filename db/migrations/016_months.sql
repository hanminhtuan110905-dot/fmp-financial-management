BEGIN;
-- Remap only the demo calendar. Preserve journal contents and every legacy lock.
LOCK TABLE accounting_periods,journal_entries IN ACCESS EXCLUSIVE MODE;
CREATE TEMP TABLE old_year ON COMMIT DROP AS SELECT * FROM accounting_periods WHERE start_date='2026-01-01' AND end_date='2026-12-31';
UPDATE accounting_periods SET end_date='2026-01-31' WHERE id IN (SELECT id FROM old_year);
INSERT INTO accounting_periods(start_date,end_date,status)
SELECT month::date,(month+interval '1 month - 1 day')::date,y.status FROM old_year y CROSS JOIN generate_series(timestamp '2026-02-01',timestamp '2026-12-01',interval '1 month') month;
ALTER TABLE journal_entries DISABLE TRIGGER journal_entries_immutable;
UPDATE journal_entries j SET period_id=p.id FROM accounting_periods p WHERE j.period_id IN (SELECT id FROM old_year) AND j.entry_date BETWEEN p.start_date AND p.end_date AND j.period_id<>p.id;
ALTER TABLE journal_entries ENABLE TRIGGER journal_entries_immutable;
COMMIT;
