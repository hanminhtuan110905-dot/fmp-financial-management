import assert from "node:assert/strict";
import pg from "pg";
const origin=process.env.FMP_TEST_ORIGIN || "http://127.0.0.1:3000";
const db=new pg.Client();
await db.connect();
try {
  const login=await fetch(origin+"/api/auth/login",{method:"POST",headers:{origin,"Content-Type":"application/json"},body:JSON.stringify({username:"checker_all",password:process.env.FMP_DEMO_CHECKER_PASSWORD})});
  assert.equal(login.status,200);
  const cookie=login.headers.get("set-cookie").split(";")[0];
  async function get(path){
    const r=await fetch(origin+path,{headers:{cookie}});
    assert.equal(r.status,200,path);
    return r.json();
  }
  const list=await get("/api/documents?page=7&pageSize=20");
  assert.equal(list.documents.length,20);
  assert.equal(list.pagination.total,(await db.query("SELECT count(*)::int AS n FROM demo_documents")).rows[0].n);
  const first=(await db.query("SELECT min(id) AS id FROM demo_documents")).rows[0].id;
  assert.equal((await get("/api/documents/"+first)).document.id, first);
  const q=await get("/api/documents?q="+encodeURIComponent("Chi phí văn phòng phẩm – Hà Nội"));
  assert.ok(q.documents.some(d=>d.amount==="200000"));
  const stats=await get("/api/stats?branchId=HN");
  const ledger=await get("/api/ledger?branchId=HN&pageSize=25&page=2");
  assert.ok(ledger.lines.every(l=>l.branch_code==="HN"));
  const opening=await get("/api/ledger?q=HN-2026-demo&branchId=HN");
  assert.equal(opening.pagination.total,1);
  assert.equal(opening.lines.length,2);
  assert.ok(opening.lines.every(line=>line.source_key==="HN-2026-demo"));
  const balance=await get("/api/trial-balance?branchId=HN");
  assert.equal(stats.summary.cash_balance,String(balance.accounts.filter(a=>["111","112"].includes(a.code)).reduce((sum,a)=>sum+BigInt(a.balance_debit)-BigInt(a.balance_credit),0n)));
  console.log("Verified pagination, old document detail, practice voucher, branch ledger and reconciled cash balance:",stats.summary.cash_balance);
} finally {await db.end();}
