import { redirect } from "next/navigation";
import { currentUser } from "@/lib/page-user";
import Dashboard from "./Dashboard";

export default async function Workspace() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.managesUsers) redirect("/admin");
  return <Dashboard />;
}
