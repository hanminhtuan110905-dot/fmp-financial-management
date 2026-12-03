-- Historical actors are disabled. Login uses the existing demo accounts.
CREATE TEMP TABLE people ON COMMIT DROP AS
SELECT n AS slot, 'vol_maker_'||n AS username, b.id AS branch_id,
 (ARRAY['Minh','An','Linh','Hà','Nam','Chi','Tú'])[1+(n-1)%7] || ' · ' || b.code || ' ' || n AS display_name
FROM generate_series(1,21) n JOIN branches b ON b.code=CASE WHEN n%2=1 THEN 'HN' ELSE 'HCM' END;
INSERT INTO app_users(username,display_name,role,branch_id,is_active,password_hash)
SELECT username,display_name,'maker',branch_id,false,'historical-demo' FROM people;
CREATE TEMP TABLE fixtures ON COMMIT DROP AS
WITH inputs AS (
 SELECT n,(n-1)/2 AS pair, n >= {{COUNT}}-99 AS recent FROM generate_series(1,{{COUNT}}) n
)
SELECT n, b.id AS branch_id,
 CASE WHEN n={{COUNT}} OR (recent AND b.code='HN') THEN (SELECT id FROM app_users WHERE username='maker_hn') ELSE u.id END AS maker_id,
 CASE WHEN n={{COUNT}} THEN 'pending' WHEN NOT recent THEN 'posted'
      WHEN n%3=0 THEN 'draft' WHEN n%3=1 THEN 'pending' ELSE 'rejected' END AS state,
 CASE WHEN n={{COUNT}} OR n%2=0 THEN 'expense' ELSE 'receipt' END AS kind,
 CASE WHEN n={{COUNT}} THEN 200000 ELSE 10000*(1+pair%90) END AS amount,
 CASE WHEN n={{COUNT}} THEN 'Chi phí văn phòng phẩm – Hà Nội'
      WHEN n%2=1 THEN 'Thu phí dịch vụ theo hợp đồng ' || (pair+1)
      ELSE (ARRAY['Chi văn phòng phẩm','Chi vận chuyển','Chi bảo trì văn phòng'])[1+pair%3] || ' · đợt ' || (pair+1) END AS memo,
 DATE '2026-01-01'+((n-1)::bigint*364/({{COUNT}}-1))::int + CASE WHEN n%2=0 AND NOT recent THEN least(5,364-((n-1)::bigint*364/({{COUNT}}-1))::int) ELSE 0 END AS day
FROM inputs JOIN branches b ON b.code=CASE WHEN n={{COUNT}} OR pair%2=0 THEN 'HN' ELSE 'HCM' END
JOIN people p ON p.slot=CASE WHEN b.code='HN' THEN 1+2*((pair/2)%11) ELSE 2+2*((pair/2)%10) END
JOIN app_users u ON u.username=p.username;
INSERT INTO demo_documents(branch_id,maker_id,checker_id,kind,amount,memo,entry_date,state,rejection_reason,fixture_key)
SELECT branch_id,maker_id,CASE WHEN state IN ('posted','rejected') THEN (SELECT id FROM app_users WHERE username='checker_all') END,
 kind,amount,memo,day,state,CASE WHEN state='rejected' THEN 'Cần bổ sung chứng từ đối chiếu.' END,'volume-v1:'||n
FROM fixtures ORDER BY n;
CREATE TEMP TABLE batch ON COMMIT DROP AS SELECT d.*, (d.entry_date + time '09:00') AT TIME ZONE 'Asia/Ho_Chi_Minh' AS event_time
FROM demo_documents d WHERE fixture_key LIKE 'volume-v1:%';
INSERT INTO demo_history(document_id,actor,action,details,created_at)
SELECT id, maker_id,'create','{}'::jsonb,event_time FROM batch UNION ALL
SELECT id, maker_id,'submit','{}'::jsonb,event_time+interval '10 minutes' FROM batch WHERE state<>'draft' UNION ALL
SELECT id, checker_id,CASE WHEN state='posted' THEN 'post' ELSE 'reject' END,
 jsonb_build_object('reason',rejection_reason),event_time+interval '30 minutes' FROM batch WHERE checker_id IS NOT NULL;
INSERT INTO demo_holds(document_id,approved_by,expires_at,consumed_at)
SELECT id,checker_id,event_time+interval '50 minutes',event_time+interval '30 minutes' FROM batch WHERE state='posted' AND kind='expense';
INSERT INTO demo_history(document_id,actor,action,details,created_at)
SELECT id,checker_id,'reserve','{}'::jsonb,event_time+interval '20 minutes' FROM batch WHERE state='posted' AND kind='expense';
INSERT INTO journal_entries(source_type,source_key,branch_id,period_id,entry_date,description,created_by,created_at)
SELECT 'document',d.id::text,d.branch_id,p.id,d.entry_date,d.memo,d.checker_id,d.event_time+interval '30 minutes'
FROM batch d JOIN accounting_periods p ON d.entry_date BETWEEN p.start_date AND p.end_date AND p.status='open'
WHERE d.state='posted' ORDER BY d.id;
INSERT INTO journal_lines(journal_id,account_id,debit,credit)
SELECT j.id,a.id,CASE WHEN a.code=m.debit THEN d.amount ELSE 0 END,CASE WHEN a.code=m.credit THEN d.amount ELSE 0 END
FROM batch d JOIN journal_entries j ON j.source_type='document' AND j.source_key=d.id::text
JOIN (VALUES ('receipt','112','511'),('expense','6427','112')) AS m(kind,debit,credit) ON m.kind=d.kind
JOIN ledger_accounts a ON a.code IN (m.debit,m.credit) AND a.is_active;

-- Reverse one completed HCM expense in the same open period.
CREATE TEMP TABLE reversal_sample ON COMMIT DROP AS
SELECT d.*,j.id AS original FROM batch d JOIN branches b ON b.id=d.branch_id
JOIN journal_entries j ON j.source_type='document' AND j.source_key=d.id::text
WHERE b.code='HCM' AND d.kind='expense' AND d.state='posted' ORDER BY d.id DESC LIMIT 1;
INSERT INTO journal_entries(source_type,source_key,branch_id,period_id,entry_date,description,created_by,reversed_entry_id,created_at)
SELECT 'reversal',r.id::text,r.branch_id,(SELECT id FROM accounting_periods WHERE DATE '2026-12-31' BETWEEN start_date AND end_date),DATE '2026-12-31','Đảo phiếu chi đã hủy',r.checker_id,r.original,
 TIMESTAMPTZ '2026-12-31 10:00+07' FROM reversal_sample r JOIN journal_entries j ON j.id=r.original;
INSERT INTO journal_lines(journal_id,account_id,debit,credit)
SELECT j.id,l.account_id,l.credit,l.debit FROM reversal_sample r JOIN journal_entries j ON j.reversed_entry_id=r.original
JOIN journal_lines l ON l.journal_id=r.original;
INSERT INTO demo_reversals(document_id,reason,entry_date,maker_id,checker_id,journal_id)
SELECT r.id,'Phiếu chi đã hủy',j.entry_date,r.maker_id,r.checker_id,j.id FROM reversal_sample r JOIN journal_entries j ON j.reversed_entry_id=r.original;
INSERT INTO demo_history(document_id,actor,action,details,created_at)
SELECT id,maker_id,'request-reversal','{}'::jsonb,TIMESTAMPTZ '2026-12-31 09:45+07' FROM reversal_sample UNION ALL
SELECT id,checker_id,'approve-reversal','{}'::jsonb,TIMESTAMPTZ '2026-12-31 10:00+07' FROM reversal_sample;
