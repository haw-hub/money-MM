"use client";
import Link from "next/link";
export default function AccountError({ reset }: { reset: () => void }) {
  return <section className="auth-panel card"><h1>အကောင့်ကို ဖွင့်မရသေးပါ</h1><p>ချိတ်ဆက်မှုကို စစ်ပြီး ပြန်စမ်းပါ။ စီမံသူအနေဖြင့် SQL migrations ထည့်သွင်းပြီးကြောင်းလည်း စစ်ဆေးပါ။</p><button className="primary-button" onClick={reset}>ပြန်စမ်းရန်</button><Link href="/login" className="preview-link">အကောင့်ဝင်ရန်</Link></section>;
}
