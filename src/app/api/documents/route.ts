import {reportAccess,branchScope,documentColumns,documentTables} from "@/lib/report-query";
import { executeDocument } from "@/lib/documents";
import { NextRequest } from "next/server";
import { getSessionUser, sameOrigin } from "@/lib/auth";
import { getDbPool } from "@/lib/db";

export const runtime = "nodejs";



export async function GET(req: NextRequest) {
  const access = await reportAccess(req);
  if (access.error) return access.error;
  const {user,q,values,page,size} = access;
  const term = (q.get("q") || "").trim().replace(/^#/, "");
  const base = `FROM demo_documents d JOIN branches b ON b.id=d.branch_id JOIN app_users m ON m.id=d.maker_id WHERE ${branchScope}
    AND d.entry_date BETWEEN $3::date AND $4::date AND ($5='' OR strpos(lower(d.memo),lower($5))>0 OR d.id::text=$5 OR lower(d.number)=lower($5))
    AND ($6='' OR d.kind=$6) AND ($8='' OR strpos(lower(m.display_name),lower($8))>0) AND ($7::bigint IS NULL OR d.maker_id=$7)`;
  const args = [...values,term,q.get("kind") || "",user.role==="maker" ? user.id : null,q.get("maker")||""];
  const db=getDbPool();
  const totals=await db.query(`SELECT d.state,count(*)::int AS n ${base} GROUP BY d.state`,args);
  const counts:Record<string,number>={all:0,draft:0,pending:0,rejected:0,posted:0};
  for (const row of totals.rows) { counts[row.state]=row.n; counts.all+=row.n; }
  const state=q.get("state") || "";
  const total=state ? (counts[state] || 0) : counts.all;
  const result=await db.query(`SELECT ${documentColumns} FROM ${documentTables}
     WHERE d.id IN (SELECT d.id ${base} AND ($9='' OR d.state=$9) ORDER BY d.id DESC LIMIT $10 OFFSET $11)
     ORDER BY d.id DESC`,[...args,state,size,(page-1)*size]);
  const periods=await db.query("SELECT id,start_date::text,end_date::text,status FROM accounting_periods ORDER BY start_date");
  return Response.json({documents:result.rows,role:user.role,periods:periods.rows,counts,
    pagination:{page,pageSize:size,total,totalPages:Math.ceil(total/size)}});

}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return Response.json({ error: "BAD_ORIGIN" }, { status: 403 });
  const user = await getSessionUser(req);
  if (!user) return Response.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  if (user.managesUsers) return Response.json({ error: "FORBIDDEN" }, { status: 403 });

  let body: Record<string, unknown>;
  try {
    const raw: unknown = await req.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return Response.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
    }
    body = raw as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Dữ liệu JSON không hợp lệ." }, { status: 400 });
  }

  const permission:Record<string,string>={create:"maker",submit:"maker",revise:"maker","request-reversal":"maker",post:"checker",reserve:"checker",reject:"checker","first-approval":"checker","approve-reversal":"checker","close-period":"checker","reopen-period":"checker"};
  if(typeof body.action!=="string" || !Object.hasOwn(permission,body.action))return Response.json({error:"Thao tác không hợp lệ."},{status:400});
  if(permission[body.action]!==user.role)return Response.json({error:"Không đủ quyền."},{status:403});
  return executeDocument(user,body,req.headers.get("Idempotency-Key"));
}

