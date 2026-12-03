if(process.env.PGDATABASE!=='fmp_test') throw Error('Use a clean isolated fmp_test database.');
import assert from 'node:assert/strict';
const origin='http://127.0.0.1:3000';
async function request(path, cookie='', body){
  return fetch(origin+path,{method:body?'POST':'GET',headers:{origin,cookie,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
}
async function login(username,password){
  const result=await request('/api/auth/login','',{username,password});
  assert.equal(result.status,200);
  return result.headers.get('set-cookie').split(';')[0];
}
const maker=await login('maker_hn',process.env.FMP_DEMO_MAKER_PASSWORD);
const checker=await login('checker_all',process.env.FMP_DEMO_CHECKER_PASSWORD);
const path='/api/documents';
const hcm=await login('maker_hcm',process.env.FMP_DEMO_MAKER_PASSWORD);
const key=crypto.randomUUID();
const payload={action:'create',kind:'expense',date:'2026-02-01',amount:'1',memo:'Concurrent draft'};
const sendDraft=(body)=>fetch(origin+path,{method:'POST',headers:{origin,cookie:maker,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify(body)});
const responses=await Promise.all([sendDraft(payload),sendDraft(payload)]);
assert.deepEqual(responses.map(r=>r.status),[200,200]);
const [first,second]=await Promise.all(responses.map(r=>r.json()));
assert.ok(first.id);
assert.equal(first.id,second.id);
assert.equal((await sendDraft({...payload,amount:'2'})).status,409);
const detail=await (await request(path+'/'+first.id,maker)).json();
assert.equal(detail.history.filter(event=>event.action==='create').length,1);
assert.equal((await request(path+'/'+first.id,hcm)).status,404);
assert.equal((await request(path,hcm,{action:'submit',id:first.id,version:1})).ok,false);
console.log('Verified concurrent draft replay, conflicting payload, single history event and branch isolation.');

assert.equal((await request(path)).status,401);
async function act(cookie,body,status=200){
  if(body.id && body.version===undefined) body.version=1;
  const r=await request(path,cookie,body);
  assert.equal(r.status,status,JSON.stringify([body.action,await r.text()]));
}
for(const [kind,amount] of [['receipt','300000'],['expense','80000'],['transfer','100000']]){
  const memo='CI '+kind;
  const created=await request(path,maker,{action:'create',kind,amount,memo,date:'2026-02-01'});
  assert.equal(created.status,200);
  const {id}=await created.json();
  assert.ok(id);
  assert.equal((await (await request(path+'/'+id,maker)).json()).document.memo,memo);
  await act(maker,{action:'submit',id});
  await act(maker,{action:'post',id},403);
  if(kind!=='receipt'){
    await act(checker,{action:'post',id},409);
    await act(checker,{action:'reserve',id});
  }
  await act(checker,{action:'post',id});
  await act(checker,{action:'post',id},409);
}
const {accounts}=await (await request('/api/trial-balance',checker)).json();
assert.equal(accounts.find(a=>a.code==='112').balance_debit,'1120000');
assert.equal(accounts.find(a=>a.code==='111').balance_debit,'100000');
console.log('Verified login, document approvals, holds, duplicate rejection and balances.');

const list=async()=> (await (await request(path,checker)).json()).documents;
const transfer=(await list()).find(row=>row.memo==='CI transfer');
await act(maker,{action:'request-reversal',id:transfer.id,memo:'Sai quỹ nhận',date:'2026-02-02'});
await act(maker,{action:'approve-reversal',id:transfer.id},403);
await act(checker,{action:'approve-reversal',id:transfer.id});
await act(checker,{action:'approve-reversal',id:transfer.id},409);
const restored=(await (await request('/api/trial-balance',checker)).json()).accounts;
assert.equal(restored.find(row=>row.code==='112').balance_debit,'1220000');
assert.equal(restored.find(row=>row.code==='111').balance_debit,'0');
async function pendingForSource(kind, amount, sourceAccount) {
  const row=await request(path,maker,{action:'create',kind,amount,sourceAccount,date:'2026-02-02',memo:'Source control'});
  assert.equal(row.status,200);
  const {id}=await row.json();
  await act(maker,{action:'submit',id});
  return id;
}
const depositToCash=await pendingForSource('transfer','100000','112');
await act(checker,{action:'reserve',id:depositToCash});
await act(checker,{action:'post',id:depositToCash});
const cashIds=await Promise.all([pendingForSource('expense','70000','111'),pendingForSource('expense','70000','111')]);
const reservations=await Promise.all(cashIds.map(id=>request(path,checker,{action:'reserve',version:1,id})));
assert.deepEqual(reservations.map(r=>r.status).sort(),[200,409]);
const winner=reservations.findIndex(r=>r.ok);
const cashDetail=await (await request(path+'/'+cashIds[winner],checker)).json();
assert.equal(cashDetail.document.funds.available,'30000');
const bankExpense=await pendingForSource('expense','200000','112');
await act(checker,{action:'reserve',id:bankExpense});
const bankDetail=await (await request(path+'/'+bankExpense,checker)).json();
assert.equal(bankDetail.document.funds.held,'200000');
await act(checker,{action:'post',id:bankExpense});
const admin=await login('admin_fmp',process.env.FMP_DEMO_ADMIN_PASSWORD);
const otherPassword=crypto.randomUUID();
assert.equal((await request('/api/admin/users',admin,{action:'create',username:'ci_checker2',name:'Second checker',role:'checker',branchId:null,active:true,password:otherPassword})).status,200);
const otherChecker=await login('ci_checker2',otherPassword);
const posted=await Promise.all([checker,otherChecker].map(cookie=>request(path,cookie,{action:'post',id:cashIds[winner],version:1})));
assert.deepEqual(posted.map(r=>r.status).sort(),[200,409]);
const cashLedger=await (await request('/api/ledger?sourceKey='+cashIds[winner],checker)).json();
assert.equal(cashLedger.pagination.total,1);
assert.equal(cashLedger.lines.length,2);
assert.ok(cashLedger.lines.some(line=>line.account_code==='111' && line.credit==='70000'));
await act(checker,{action:'reject',id:cashIds[1-winner],reason:'Nguồn tiền không đủ'});
console.log('Verified concurrent cash reservations, independent bank funds and cash posting.');
await act(maker,{action:'create',kind:'expense',amount:'100',memo:'CI revise',date:'2026-02-01'});
const draft=(await list()).find(row=>row.memo==='CI revise');
await act(maker,{action:'revise',id:draft.id,amount:'200',memo:'CI revised',date:'2026-02-01'});
await act(maker,{action:'submit',id:draft.id,version:1},409);
await act(maker,{action:'submit',id:draft.id,version:2});
const {periods}=await (await request(path,checker)).json();
const period=periods.find(p=>p.start_date==='2026-02-01');
await act(checker,{action:'close-period',id:period.id},409);
await act(checker,{action:'reject',id:draft.id,version:2},400);
await act(checker,{action:'reject',id:draft.id,version:2,reason:'Cần bổ sung chứng từ.'});
const lastReceipt=await pendingForSource('receipt','123','112');
const [close,post]=await Promise.all([
  request(path,checker,{action:'close-period',id:period.id}),
  request(path,otherChecker,{action:'post',id:lastReceipt,version:1}),
]);
assert.equal(post.status,200);
assert.ok([200,409].includes(close.status));
if(close.status===409) await act(checker,{action:'close-period',id:period.id});
const finalLedger=await (await request('/api/ledger?sourceKey='+lastReceipt,checker)).json();
assert.equal(finalLedger.pagination.total,1);
assert.deepEqual(finalLedger.lines.map(l=>[l.debit,l.credit]).sort(),[['0','123'],['123','0']]);
console.log('Verified two independent checkers posting one journal and closure racing a pending receipt.');
await act(maker,{action:'revise',id:draft.id,version:2,amount:'300',memo:'CI closed',date:'2026-02-01'});
await act(maker,{action:'submit',id:draft.id,version:3},409);
await act(checker,{action:'reopen-period',id:period.id,memo:'Kiểm tra điều chỉnh theo hồ sơ'});
const reopened=await (await request(path,checker)).json();
assert.equal(reopened.periods.length,12);
assert.equal(reopened.periods.find(p=>p.id===period.id).status,'open');
assert.match(detail.document.number,/^HN-PC-2026-[0-9]{6,}$/);
const byNumber=await (await request(path+'?q='+encodeURIComponent(detail.document.number),maker)).json();
assert.equal(byNumber.pagination.total,1);
const attachUrl=path+'/'+first.id+'/attachment';
const picture=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aDXsAAAAASUVORK5CYII=','base64');
const imageUpload=await fetch(origin+attachUrl,{method:'POST',headers:{origin,cookie:maker},body:picture});
assert.equal(imageUpload.status,204);
assert.equal((await request(attachUrl,hcm)).status,404);
assert.deepEqual(Buffer.from(await (await request(attachUrl,maker)).arrayBuffer()),picture);
await act(maker,{action:'create',kind:'expense',amount:'0',memo:'Invalid',date:'2026-02-01'},400);
await act(maker,{action:'create',kind:'expense',amount:'1',memo:'Invalid',date:'2026-02-30'},400);
console.log('Verified revisions, independent reversal, duplicate reversal and period closure.');


const usersPath='/api/admin/users';
assert.equal((await request(usersPath,maker)).status,403);
assert.equal((await request(usersPath,checker)).status,403);
assert.equal((await request(usersPath)).status,401);
const createReader={action:'create',username:'ci_reader',name:'Kiểm tra',role:'viewer',branchId:null,active:true,password:'reader-ci-ephemeral'};
assert.equal((await request(usersPath,checker,createReader)).status,403);
assert.equal((await request(usersPath,admin,createReader)).status,200);
const reader=await login(createReader.username,createReader.password);
await act(reader,{action:'create',kind:'expense',amount:'100',memo:'Read only',date:'2026-01-01'},403);
const directory=await (await request(usersPath,admin)).json();
const target=directory.users.find(u=>u.username==='ci_reader');
assert.equal((await request(usersPath,admin,{action:'update',id:target.id,role:'viewer',branchId:null,active:false})).status,200);
assert.equal((await request('/api/auth/me',reader)).status,401);

const {Client}=await import('pg').then(m=>m.default);
const inspection=new Client();await inspection.connect();
try {
  await inspection.query("UPDATE approval_policy SET second_from=100");
  const dual=await pendingForSource('receipt','100','112');
  await act(checker,{action:'post',id:dual},409);
  await act(checker,{action:'first-approval',id:dual});
  await act(checker,{action:'post',id:dual},409);
  await act(otherChecker,{action:'post',id:dual});
  const older=await pendingForSource('receipt','10','112');
  await act(checker,{action:'post',id:older});
  const newer=await pendingForSource('receipt','5','112');
  await act(checker,{action:'post',id:newer});
  await act(maker,{action:'request-reversal',id:older,date:'2026-02-03',memo:'Đảo phiếu cũ'});
  await act(checker,{action:'approve-reversal',id:older});
  const failedLogin=await request('/api/auth/login','',{username:'maker_hn',password:'wrong'});
  assert.equal(failedLogin.status,401);
  assert.ok((await inspection.query("SELECT 1 FROM auth_events WHERE username='maker_hn' AND NOT success")).rowCount);
  await assert.rejects(inspection.query("DELETE FROM auth_events WHERE id=(SELECT min(id) FROM auth_events)"));
  await assert.rejects(inspection.query("UPDATE demo_history SET action=action WHERE id=(SELECT min(id) FROM demo_history)"));
  console.log('Verified threshold equality, independent approvals, older reversal and protected audit.');

  // A future-dated posted receipt is visible in the cumulative ledger, but must
  // never fund an expense dated earlier. Use only the isolated fmp_test database.
  const before=(await inspection.query(`SELECT coalesce(sum(l.debit-l.credit),0)::bigint AS booked
    FROM journal_entries j JOIN journal_lines l ON l.journal_id=j.id
    JOIN ledger_accounts a ON a.id=l.account_id JOIN branches b ON b.id=j.branch_id
    WHERE b.code='HN' AND a.code='112' AND j.entry_date<=DATE '2026-02-04'`)).rows[0].booked;
  assert.ok(BigInt(before)>0n && BigInt(before)<9000000n);
  await inspection.query('BEGIN');
  try {
    const entry=(await inspection.query(`INSERT INTO journal_entries
      (source_type,source_key,branch_id,period_id,entry_date,description)
      SELECT 'test-future','future-receipt-1',b.id,p.id,DATE '2026-02-05','Future receipt for cash control'
      FROM branches b JOIN accounting_periods p ON DATE '2026-02-05' BETWEEN p.start_date AND p.end_date
      WHERE b.code='HN' AND p.status='open' RETURNING id`)).rows[0];
    assert.ok(entry?.id);
    await inspection.query(`INSERT INTO journal_lines(journal_id,account_id,debit,credit)
      SELECT $1,id,CASE WHEN code='112' THEN 1000000 ELSE 0 END,
        CASE WHEN code='511' THEN 1000000 ELSE 0 END
      FROM ledger_accounts WHERE code IN ('112','511')`,[entry.id]);
    await inspection.query('COMMIT');
  } catch(error) {await inspection.query('ROLLBACK');throw error;}
  const amount=String(BigInt(before)+1n);
  const candidate=await request(path,maker,{action:'create',kind:'expense',amount,
    memo:'Must not spend future receipt',date:'2026-02-04'});
  assert.equal(candidate.status,200);
  const {id:candidateId}=await candidate.json();
  await act(maker,{action:'submit',id:candidateId});
  const candidateDetail=(await (await request(path+'/'+candidateId,checker)).json()).document;
  assert.equal(candidateDetail.funds.booked,String(before));
  assert.equal(candidateDetail.funds.future_delta,'1000000');
  assert.equal(candidateDetail.funds.min_booked,String(before));
  await act(checker,{action:'reserve',id:candidateId},409);
  console.log('Verified future receipt cannot fund an earlier expense.');
} finally {await inspection.end();}
