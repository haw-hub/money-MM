"use client";
export default function ErrorPage({ reset }: { reset: () => void }) { return <main className="auth-panel card"><h1>ခေတ္တ ချိတ်ဆက်မရပါ</h1><p>ချိတ်ဆက်မှုနဲ့ database ပြင်ဆင်မှုကို စစ်ပြီး ပြန်စမ်းပါ။</p><button className="primary-button" onClick={reset}>ပြန်စမ်းရန်</button></main>; }
