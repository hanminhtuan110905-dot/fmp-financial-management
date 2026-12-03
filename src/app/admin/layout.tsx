import { redirect, forbidden } from "next/navigation";
import { currentUser } from "@/lib/page-user";
export default async function AdminLayout({children}: {children: React.ReactNode}) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!user.managesUsers) forbidden();
  return children;
}
