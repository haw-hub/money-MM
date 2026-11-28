"use client";
import { useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { onboardingSchema } from "@/lib/validation/account";
import type { z } from "zod";

export type AccountValues = z.infer<typeof onboardingSchema>;
const initial: AccountValues = { display_name: "", language: "my", currency: "MMK", timezone: "Asia/Yangon", monthly_income_estimate: 0, salary_day: null, budget_method: "custom", wallets: [] };
const text = {
  my: { title: "သင့်အတွက် စတင်ပြင်ဆင်ကြမယ်", profile: "ကိုယ်ရေးအချက်အလက်", intro: "ခန့်မှန်းလစဉ်ဝင်ငွေကို ဖြည့်နိုင်ပါတယ်။ စတင်သုံးတဲ့အခါ လက်ရှိပိုက်ဆံအိတ်နဲ့ လက်ကျန်တွေကိုပါ ထည့်နိုင်ပါတယ်။", name: "အမည်", language: "ဘာသာစကား", currency: "ငွေကြေး", timezone: "အချိန်ဇုန်", income: "လစဉ်ဝင်ငွေ ခန့်မှန်းချက် (MMK)", salary: "လစာရတဲ့ရက် (မဖြည့်လည်းရပါတယ်)", budget: "ဘတ်ဂျက်နည်းလမ်း", wallets: "လက်ရှိပိုက်ဆံအိတ်များ", add: "ပိုက်ဆံအိတ်ထည့်ရန်", remove: "ဖယ်ရန်", wallet: "ပိုက်ဆံအိတ်အမည်", type: "အမျိုးအစား", opening: "စတင်လက်ကျန် (MMK)", note: "မရသေးတဲ့လစာကို ဝင်ငွေအဖြစ် မတွက်ထားပါဘူး။ စတင်လက်ကျန်ကိုလည်း ဒီလဝင်ငွေထဲ ထည့်မတွက်ပါဘူး။", finish: "သိမ်းပြီး စတင်ရန်", save: "ပြောင်းလဲမှုသိမ်းရန်", skip: "မဖြစ်မနေမဟုတ်တဲ့ အချက်တွေကို ကျော်ရန်", error: "အချက်အလက်မှန်ကန်မှုကို စစ်ပါ။ MMK ငွေပမာဏကို ကိန်းပြည့်ဖြည့်ပါ။", failed: "သိမ်းဆည်းမှု မအောင်မြင်ပါ။ ပြန်စမ်းပါ။", saved: "သိမ်းဆည်းပြီးပါပြီ။", busy: "သိမ်းနေပါသည်…" },
  en: { title: "Let’s make this yours", profile: "Your profile", intro: "Income estimates and existing wallet balances are optional.", name: "Display name", language: "Language", currency: "Currency", timezone: "Timezone", income: "Monthly income estimate (MMK)", salary: "Salary day (optional)", budget: "Budget method", wallets: "Existing wallets", add: "Add wallet", remove: "Remove", wallet: "Wallet name", type: "Wallet type", opening: "Opening balance (MMK)", note: "An income estimate is not received income. An opening balance is not monthly income.", finish: "Save and get started", save: "Save changes", skip: "Skip optional details", error: "Check your details. MMK amounts must be whole numbers.", failed: "Could not save. Please try again.", saved: "Changes saved.", busy: "Saving…" },
};
export function ProfileForm({ onboarding = false, defaults = initial }: { onboarding?: boolean; defaults?: AccountValues }) {
  const [message, setMessage] = useState("");
  const router = useRouter();
  const { register, control, getValues, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<AccountValues>({ resolver: zodResolver(onboardingSchema), defaultValues: defaults });
  const { fields, append, remove } = useFieldArray({ control, name: "wallets" });
  const language = useWatch({ control, name: "language" }), t = text[language];
  async function submit(values: AccountValues) {
    setMessage("");
    try {
      const payload = onboarding ? values : Object.fromEntries(Object.entries(values).filter(([key]) => key !== "wallets"));
      const response = await fetch(onboarding ? "/api/onboarding" : "/api/profile", { method: onboarding ? "POST" : "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!response.ok) { setMessage(t.failed); return; }
      if (onboarding) { router.replace("/app"); router.refresh(); }
      else { setMessage(t.saved); router.refresh(); }
    } catch { setMessage(t.failed); }
  }
  return <section className="profile-panel card" lang={language}><p className="eyebrow">MONEY MM</p><h1>{onboarding ? t.title : t.profile}</h1><p className="account-muted">{t.intro}</p><form onSubmit={handleSubmit(submit)}>
    <label className="field">{t.name}<input autoComplete="nickname" maxLength={60} {...register("display_name")}/></label>
    <div className="form-grid"><label className="field">{t.language}<select {...register("language")}><option value="my">မြန်မာ</option><option value="en">English</option></select></label><label className="field">{t.currency}<select {...register("currency")}><option value="MMK">{language==='my'?'မြန်မာကျပ် (MMK)':'MMK · Myanmar Kyat'}</option></select></label></div>
    <label className="field">{t.timezone}<input list="timezones" {...register("timezone")}/><datalist id="timezones"><option value="Asia/Yangon"/><option value="Asia/Bangkok"/><option value="Asia/Singapore"/><option value="UTC"/></datalist></label>
    <div className="form-grid"><label className="field">{t.income}<input type="number" min="0" max="1000000000000" step="1" {...register("monthly_income_estimate", { valueAsNumber: true })}/></label><label className="field">{t.salary}<input type="number" min="1" max="31" {...register("salary_day", { setValueAs: value => value === "" || value == null ? null : Number(value) })}/></label></div>
    <label className="field">{t.budget}<select {...register("budget_method")}><option value="custom">{language === "my" ? "စိတ်ကြိုက်" : "Custom allocation"}</option><option value="50_30_20">50 / 30 / 20</option><option value="zero_based">{language === "my" ? "ဝင်ငွေတစ်ကျပ်မကျန် ခွဲဝေသုံးရန်" : "Zero-based budgeting"}</option></select></label>
    {onboarding && <fieldset className="wallet-fieldset"><legend>{t.wallets}</legend>{fields.map((field, index) => <div className="wallet-inputs" key={field.id}><label className="field">{t.wallet}<input {...register(`wallets.${index}.name`)} placeholder="Cash / KBZPay / WavePay"/></label><div className="form-grid"><label className="field">{t.type}<select {...register(`wallets.${index}.type`)}>{["cash","mobile","bank","savings","other"].map((type,i) => <option key={type} value={type}>{language === "my" ? ["ငွေသား","မိုဘိုင်းပိုက်ဆံအိတ်","ဘဏ်","စုငွေ","အခြား"][i] : type}</option>)}</select></label><label className="field">{t.opening}<input type="number" min="0" step="1" {...register(`wallets.${index}.opening_balance`, { valueAsNumber: true })}/></label></div><button className="text-link" type="button" onClick={() => remove(index)}>{t.remove}</button></div>)}<button type="button" className="secondary-button" disabled={fields.length >= 10} onClick={() => append({ name: "", type: "cash", opening_balance: 0 })}>{t.add}</button></fieldset>}
    <p className="finance-note">{t.note}</p>{Object.keys(errors).length > 0 && <p className="form-message" role="alert">{t.error}</p>}{message && <p className="form-message" role="status">{message}</p>}<button className="primary-button" disabled={isSubmitting}>{isSubmitting ? t.busy : onboarding ? t.finish : t.save}</button>
    {onboarding && <button type="button" className="secondary-button" onClick={() => reset({ ...initial, display_name: getValues("display_name"), language })}>{t.skip}</button>}
  </form></section>;
}
