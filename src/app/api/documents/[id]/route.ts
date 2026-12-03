import {NextRequest} from "next/server";
import {getDbPool} from "@/lib/db";
import {reportAccess,documentColumns,documentTables} from "@/lib/report-query";
import {fundPosition} from "@/lib/funds";

export async function GET(req:NextRequest, ctx:RouteContext<"/api/documents/[id]">) {
  const access = await reportAccess(req);
  if (access.error) return access.error;
  const {id}=await ctx.params;
  if (!/^[1-9]\d{0,17}$/.test(id)) return Response.json({}, {status:404});
  const db=getDbPool();
  const {rows:[document]}=await db.query(`SELECT ${documentColumns}, (SELECT d.amount>=second_from FROM approval_policy) AS dual,EXISTS(SELECT 1 FROM document_files WHERE document_id=d.id) AS has_attachment FROM ${documentTables}
    WHERE d.id=$1 AND ($2::bigint IS NULL OR d.branch_id=$2)`,[id,access.user.branchId]);
  if (!document) return Response.json({}, {status:404});
  const history=await db.query(`SELECT t.id,t.action,t.created_at,t.details->>'reason' AS note,u.display_name AS actor_name
    FROM demo_history t JOIN app_users u ON u.id=t.actor WHERE t.document_id=$1 ORDER BY t.created_at,t.id`,[id]);
  const position=await fundPosition(db,document.branch_id,document.source_account,document.entry_date);
  const {rows:[holds]}=await db.query(`SELECT coalesce(sum(d.amount),0)::text AS held FROM demo_holds h
    JOIN demo_documents d ON d.id=h.document_id WHERE d.branch_id=$1 AND d.source_account=$2
      AND d.state='pending' AND h.consumed_at IS NULL AND h.expires_at>now()`,[document.branch_id,document.source_account]);
  const funds={booked:position.booked, future_delta:position.futureDelta,
    min_booked:position.minBooked,held:holds.held,
    available:String(BigInt(position.minBooked)-BigInt(holds.held))};
  return Response.json({document:{...document,funds},history:history.rows,role:access.user.role,userId:access.user.id});
}
