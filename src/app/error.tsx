"use client";
export default function ErrorPage({ reset }: { reset: () => void }) { return <main className="auth-panel card"><h1>ခေတ္တ ချိတ်ဆက်မရပါ</h1><p>အင်တာနက်ချိတ်ဆက်မှုကို စစ်ပြီး ပြန်စမ်းပေးပါ။ မရသေးရင် အက်ပ်စီမံသူကို ဆက်သွယ်ပါ။</p><button className="primary-button" onClick={reset}>ပြန်စမ်းရန်</button></main>; }
