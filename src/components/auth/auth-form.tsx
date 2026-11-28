"use client";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Eye, EyeOff, LockKeyhole, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

export type AuthMode = "login" | "register" | "forgot-password" | "reset-password";
const labels = {
  my: { login: "ပြန်လည်ကြိုဆိုပါတယ်", register: "သင့်အကောင့်ကို ဖန်တီးပါ", "forgot-password": "စကားဝှက် ပြန်သတ်မှတ်ရန်", "reset-password": "စကားဝှက်အသစ် သတ်မှတ်ပါ", subtitle: "နေ့စဉ်ငွေဝင်ငွေထွက်ကို လွယ်လွယ်ကူကူ မှတ်ထားကြမယ်။", email: "အီးမေးလ်", password: "စကားဝှက်", submit: "အကောင့်ဝင်ရန်", create: "အကောင့်ဖန်တီးရန်", send: "ပြန်သတ်မှတ်ရန်လင့်ခ် ပို့မည်", save: "စကားဝှက်သိမ်းရန်", forgot: "စကားဝှက် မေ့နေပါသလား။", new: "အကောင့်မရှိသေးပါသလား။", existing: "အကောင့်ရှိပြီးသားလား။", preview: "အက်ပ်ပုံစံ ကြည့်ရန်", busy: "ဆောင်ရွက်နေပါသည်…", required: "အချက်အလက် မှန်ကန်စွာ ဖြည့်ပါ။", long: "အနည်းဆုံး စာလုံး ၁၂ လုံး သုံးပါ။", check: "ဒီအီးမေးလ်နဲ့ ဆောင်ရွက်ခွင့်ရှိရင် ဆက်လုပ်ဖို့လင့်ခ် ပို့ပေးပါမယ်။ မလိုလားအပ်သောစာများ (Spam) ထဲမှာလည်း စစ်ကြည့်ပါ။", setup: "Supabase ချိတ်ဆက်ရန် လိုအပ်နေပါသည်။", setupDetail: "ပရောဂျက်၏ .env.local တွင် Supabase URL နှင့် publishable key ကို ထည့်ပြီး SQL migrations ကို အသုံးပြုရပါမည်။", fail: "ဆောင်ရွက်မှု မအောင်မြင်ပါ။ အချက်အလက်စစ်ပြီး ပြန်စမ်းပါ။", invalid: "အီးမေးလ် သို့မဟုတ် စကားဝှက် မမှန်ပါ။ အီးမေးလ်အတည်ပြုပြီးကြောင်း စစ်ပါ။", expired: "အတည်ပြုလင့်ခ် သက်တမ်းကုန်သွားပါသည်။ လင့်ခ်အသစ် တောင်းပါ။", rate: "တောင်းဆိုမှုများနေပါသည်။ ခဏကြာပြီး ပြန်စမ်းပါ။", google: "Google ဖြင့် ဆက်လုပ်ရန်" },
  en: { login: "Welcome back", register: "Create your account", "forgot-password": "Reset your password", "reset-password": "Choose a new password", subtitle: "A calmer way to take care of your money.", email: "Email address", password: "Password", submit: "Sign in", create: "Create account", send: "Send reset link", save: "Save new password", forgot: "Forgot password?", new: "New to Money MM?", existing: "Already have an account?", preview: "Explore UI preview", busy: "Working…", required: "Please enter valid information.", long: "Use at least 12 characters.", check: "If an eligible account exists, an email link will arrive. Please also check spam.", setup: "Connect Supabase to continue", setupDetail: "Add your Supabase URL and publishable key to .env.local and apply the SQL migrations.", fail: "We could not complete this request. Check your details and try again.", invalid: "Email or password is incorrect. Check that your email is confirmed.", expired: "This link expired or could not be verified. Request a new link.", rate: "Too many requests. Wait a moment and try again.", google: "Continue with Google" },
};

export function AuthForm({ mode, configured, googleEnabled, expired = false }: { mode: AuthMode; configured: boolean; googleEnabled: boolean; expired?: boolean }) {
  const [language, setLanguage] = useState<"my" | "en">("my");
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ email: string; password: string }>();
  const t = labels[language];
  async function send(action: string, body: object) {
    setMessage("");
    try {
      const response = await fetch(`/api/auth/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error === "INVALID_CREDENTIALS" ? t.invalid : result.error === "RATE_LIMITED" ? t.rate : t.fail); return; }
      if (result.redirect) window.location.assign(result.redirect);
      else setMessage(t.check);
    } catch { setMessage(t.fail); }
  }
  return <main className="auth-page" lang={language}>
    <header className="account-topbar"><Link href="/" className="account-brand"><span className="brand-mark">MM</span> Money MM</Link><div className="header-actions"><button className="language-button" onClick={() => setLanguage(language === "my" ? "en" : "my")}>{language === "my" ? "English" : "မြန်မာ"}</button><button className="icon-button" aria-label={language==='my'?'အလင်း / အမှောင် ပြောင်းရန်':'Theme'} onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}><Sun className="theme-sun" size={19}/><Moon className="theme-moon" size={19}/></button></div></header>
    <section className="auth-panel card"><div className="auth-symbol"><LockKeyhole size={25}/></div><p className="eyebrow">MONEY MM · PERSONAL FINANCE</p><h1>{t[mode]}</h1><p className="account-muted">{t.subtitle}</p>
      {!configured && <div role="status" className="setup-notice"><strong>{t.setup}</strong><p>{t.setupDetail}</p></div>}
      {expired && <p className="form-message" role="alert">{t.expired}</p>}
      <form onSubmit={handleSubmit(values => send(mode === "reset-password" ? "update-password" : mode, mode === "forgot-password" ? { email: values.email } : mode === "reset-password" ? { password: values.password } : values))}>
        {mode !== "reset-password" && <label className="field">{t.email}<input type="email" autoComplete="email" {...register("email", { required: t.required, maxLength: 254 })} aria-invalid={!!errors.email}/>{errors.email && <small>{t.required}</small>}</label>}
        {mode !== "forgot-password" && <label className="field">{t.password}<div className="password-input"><input type={showPassword ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} {...register("password", { required: t.required, minLength: { value: mode === "login" ? 1 : 12, message: t.long }, maxLength: 128 })} aria-invalid={!!errors.password}/><button type="button" aria-label={language==='my'?(showPassword?'စကားဝှက် ဖျောက်ရန်':'စကားဝှက် ပြရန်'):(showPassword ? "Hide password" : "Show password")} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div>{mode !== "login" && <small>{t.long}</small>}{errors.password && <small role="alert">{errors.password.message}</small>}</label>}
        {mode === "login" && <Link className="text-link forgot-link" href="/forgot-password">{t.forgot}</Link>}
        {message && <p className="form-message" role="status">{message}</p>}
        <button className="primary-button" disabled={!configured || isSubmitting}>{isSubmitting ? t.busy : mode === "login" ? t.submit : mode === "register" ? t.create : mode === "forgot-password" ? t.send : t.save}</button>
      </form>
      {googleEnabled && configured && (mode === "login" || mode === "register") && <button className="secondary-button" onClick={() => void send("google", {})}>{t.google}</button>}
      <p className="auth-footer">{mode === "register" ? t.existing : t.new} <Link className="text-link" href={mode === "register" ? "/login" : "/register"}>{mode === "register" ? t.submit : t.create}</Link></p><Link className="preview-link" href="/preview">{t.preview}</Link>
    </section>
  </main>;
}
