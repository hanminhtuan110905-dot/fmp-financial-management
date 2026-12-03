"use server";
import { withinLimit } from "@/lib/controls";
import { getDbPool } from "@/lib/db";

export async function sendContact(_: string, form: FormData) {
  const name = form.get("name");
  const email = form.get("email");
  const message = form.get("message");
  if (typeof name !== "string" || !name.trim() || name.length > 120 ||
      typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof message !== "string" || !message.trim() || message.length > 2000) {
    return "Kiểm tra họ tên, email và nội dung (tối đa 2.000 ký tự).";
  }
  try {
    if (!await withinLimit("contact-total","all",150) || !await withinLimit("contact",email.trim(),5)) return "Bạn đã gửi nhiều liên hệ. Thử lại sau 15 phút.";
    await getDbPool().query("INSERT INTO contact_messages(name,email,message) VALUES ($1,$2,$3)", [name.trim(), email.trim(), message.trim()]);
    return "ok";
  } catch { return "Chưa lưu được liên hệ. Vui lòng thử lại."; }
}
