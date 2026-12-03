import { cookies } from "next/headers";
import { readSession, SESSION_COOKIE } from "./auth";

export async function currentUser() {
  return readSession((await cookies()).get(SESSION_COOKIE)?.value);
}
