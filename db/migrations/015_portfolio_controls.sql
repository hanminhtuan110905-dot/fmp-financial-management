BEGIN;
ALTER TABLE demo_documents ADD COLUMN number text;
CREATE FUNCTION assign_document_number() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 SELECT b.code || '-' || CASE NEW.kind WHEN 'expense' THEN 'PC' WHEN 'receipt' THEN 'PT' ELSE 'CK' END
   || '-' || extract(year from NEW.entry_date)::text || '-' || lpad(NEW.id::text,greatest(6,length(NEW.id::text)),'0')
 INTO NEW.number FROM branches b WHERE b.id=NEW.branch_id;
 RETURN NEW;
END $$;
CREATE TRIGGER assign_number BEFORE INSERT ON demo_documents FOR EACH ROW EXECUTE FUNCTION assign_document_number();
UPDATE demo_documents d SET number=b.code||'-'||CASE kind WHEN 'expense' THEN 'PC' WHEN 'receipt' THEN 'PT' ELSE 'CK' END||'-'||extract(year from entry_date)::text||'-'||lpad(d.id::text,greatest(6,length(d.id::text)),'0') FROM branches b WHERE b.id=d.branch_id;
ALTER TABLE demo_documents ALTER COLUMN number SET NOT NULL, ADD UNIQUE(number);
CREATE TABLE auth_events(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, username text NOT NULL, success boolean NOT NULL, occurred_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE request_limits(bucket text PRIMARY KEY, started_at timestamptz NOT NULL, hits integer NOT NULL);
CREATE TRIGGER auth_history_immutable BEFORE UPDATE OR DELETE ON auth_events FOR EACH ROW EXECUTE FUNCTION protect_ledger_row();
CREATE TRIGGER document_history_immutable BEFORE UPDATE OR DELETE ON demo_history FOR EACH ROW EXECUTE FUNCTION protect_ledger_row();
CREATE TRIGGER access_history_immutable BEFORE UPDATE OR DELETE ON access_events FOR EACH ROW EXECUTE FUNCTION protect_ledger_row();
CREATE TABLE approval_policy(singleton boolean PRIMARY KEY CHECK(singleton), maximum bigint NOT NULL CHECK(maximum BETWEEN 1 AND 999999999999));
INSERT INTO approval_policy VALUES(true,10000000);
ALTER TABLE demo_documents DROP CONSTRAINT demo_documents_amount_check, ADD CHECK(amount BETWEEN 1 AND 999999999999);
CREATE TABLE document_files(document_id bigint PRIMARY KEY REFERENCES demo_documents, mime text NOT NULL, bytes bytea NOT NULL CHECK(octet_length(bytes) BETWEEN 1 AND 2097152));
COMMIT;
