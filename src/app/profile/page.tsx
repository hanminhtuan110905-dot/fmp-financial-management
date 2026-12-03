import {redirect} from "next/navigation";
import Link from "next/link";
import {currentUser} from "@/lib/page-user";
import {getDbPool} from "@/lib/db";
import PasswordForm from "./PasswordForm";
import "../internal.css";
export default async function Profile(){
  const user=await currentUser();
  if(!user)redirect("/login");
  const branch=user.branchId ? (await getDbPool().query("SELECT name FROM branches WHERE id=$1",[user.branchId])).rows[0]?.name : "Toàn công ty";
  return <main style={{width:"min(94%,780px)",margin:"40px auto",lineHeight:1.7}}>
    <Link href={user.managesUsers?"/admin":"/workspace"}>← Không gian làm việc</Link><h1>Hồ sơ cá nhân</h1>
    <section className="card"><h2>{user.displayName}</h2><p>{user.username} · {user.managesUsers?"Quản trị":{maker:"Người lập phiếu",checker:"Người duyệt",viewer:"Người xem sổ"}[user.role]} · {branch}</p></section><PasswordForm/></main>;
}
