"use client";
import { useState } from "react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
export function AccountActions({ language = "my", deletion = false }: { language?: string; deletion?: boolean }) {
  const my = language === "my";
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const { setTheme, theme } = useTheme();
  const router = useRouter();
  async function send(action: string, body: object = {}) {
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/auth/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!response.ok) { setMessage(my ? "ဆောင်ရွက်မှု မအောင်မြင်ပါ။ ပြန်စမ်းပါ။" : "Could not complete this request. Try again."); return; }
      router.replace("/login"); router.refresh();
    } catch { setMessage(my ? "ချိတ်ဆက်မှုကို စစ်ပါ။" : "Check your connection."); }
    finally { setBusy(false); }
  }
  return <div className="account-actions"><label className="field">{my ? "အသွင်အပြင်" : "Appearance"}<select value={theme || "system"} onChange={event => setTheme(event.target.value)} suppressHydrationWarning><option value="system">{my ? "စက်၏ သတ်မှတ်ချက်အတိုင်း" : "System"}</option><option value="light">{my ? "အလင်း" : "Light"}</option><option value="dark">{my ? "အမှောင်" : "Dark"}</option></select></label><button className="secondary-button" disabled={busy} onClick={() => void send("logout")}>{my ? "အကောင့်မှ ထွက်ရန်" : "Sign out"}</button>
    {deletion && <div className="danger-zone"><h2>{my ? "အကောင့်ဖျက်ရန်" : "Delete account"}</h2><p>{my ? "သင့်အကောင့်နှင့် ဆက်စပ်ဒေတာအားလုံး အပြီးတိုင်ဖျက်မည်။ ပြန်မရနိုင်ပါ။ ဖျက်မီ ဒေတာကို ကူးယူထားပါ။" : "Permanently deletes your account and all owned records. This cannot be undone. Save your data first."}</p><button className="danger-button" onClick={() => setConfirm(!confirm)}>{confirm ? (my ? "မဖျက်တော့ပါ" : "Cancel") : (my ? "အကောင့်ဖျက်မည်" : "Delete my account")}</button>{confirm && <form onSubmit={event => { event.preventDefault(); const form = new FormData(event.currentTarget); void send("delete-account", { confirmation: form.get("confirmation"), password: form.get("password") }); }}><label className="field">{my ? "DELETE ဟု ရိုက်ထည့်ပါ" : "Type DELETE"}<input name="confirmation" required pattern="DELETE" autoComplete="off"/></label><label className="field">{my ? "အတည်ပြုရန် လက်ရှိစကားဝှက်" : "Current password to confirm"}<input name="password" type="password" autoComplete="current-password" required/></label><p className="account-muted">{my ? "Google ဖြင့်ဝင်သူများ စကားဝှက်ပြန်သတ်မှတ်ပြီး အတည်ပြုနိုင်ပါသည်။" : "Google users can set a password through password reset first."}</p><button className="danger-button" disabled={busy}>{my ? "အပြီးတိုင်ဖျက်ရန် အတည်ပြုမည်" : "Confirm permanent deletion"}</button></form>}</div>}
    {message && <p role="alert" className="form-message">{message}</p>}
  </div>;
}
