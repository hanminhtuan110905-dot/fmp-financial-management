import { redirect } from "next/navigation";
import { currentUser } from "@/lib/page-user";
export default async function DocumentsLayout({children}: {children: React.ReactNode}) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.managesUsers) redirect("/admin");
  return children;
}
