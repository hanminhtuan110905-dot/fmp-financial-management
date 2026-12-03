"use client";
import {useActionState} from "react";
import {changePassword} from "./password";
export default function PasswordForm(){
  const [message,action,pending]=useActionState(changePassword,"");
  return <form action={action} className="card"><h2>Đổi mật khẩu</h2>
    <p>Sau khi lưu, hãy đăng nhập lại trên các thiết bị.</p>
    <div className="form-grid">
    <label>Mật khẩu hiện tại<input autoComplete="current-password" type="password" name="old" required/></label>
    <label>Mật khẩu mới<input autoComplete="new-password" type="password" name="next" minLength={12} maxLength={1024} required/></label>
    <label>Nhập lại mật khẩu mới<input autoComplete="new-password" type="password" name="confirm" required/></label></div>
    <p role="status">{message}</p><button className="btn" disabled={pending}>Lưu mật khẩu</button></form>;
}
