"use client";
import { useEffect,useState } from "react";
interface InstallPrompt extends Event {prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>}
export function ServiceWorkerRegistration() {
  const [offline,setOffline]=useState(false),[install,setInstall]=useState<InstallPrompt|null>(null),[waiting,setWaiting]=useState<ServiceWorker|null>(null),[dismissed,setDismissed]=useState(false);
  useEffect(() => {
    const offlineChanged=()=>setOffline(!navigator.onLine);
    const prompt=(event:Event)=>{event.preventDefault();setInstall(event as InstallPrompt);};
    const installed=()=>setInstall(null);
    window.addEventListener('online',offlineChanged);window.addEventListener('offline',offlineChanged);window.addEventListener('beforeinstallprompt',prompt);window.addEventListener('appinstalled',installed);
    offlineChanged();
    let disposed=false;
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).then(registration => {
        const check=()=>{if(!disposed&&registration.waiting&&navigator.serviceWorker.controller)setWaiting(registration.waiting);};check();
        registration.addEventListener('updatefound',()=>{registration.installing?.addEventListener('statechange',check);});
        return registration.update();
      }).catch(() => { /* Online finance remains usable if registration fails. */ });
    }
    return ()=>{disposed=true;window.removeEventListener('online',offlineChanged);window.removeEventListener('offline',offlineChanged);window.removeEventListener('beforeinstallprompt',prompt);window.removeEventListener('appinstalled',installed);};
  }, []);
  if(!offline&&dismissed||!offline&&!install&&!waiting)return null;
  return <aside className="pwa-status" aria-label="App status"><p role="status">{offline?'အင်တာနက် ပြတ်နေပါတယ်။ ပြန်ချိတ်ဆက်ပြီးမှ ငွေစာရင်း သိမ်းပေးပါ။ Offline · reconnect before saving.':waiting?'အက်ပ်ဗားရှင်းအသစ် ရပါပြီ။ မသိမ်းရသေးတဲ့စာရင်းတွေကို အရင်သိမ်းပေးပါ။ Update ready — finish unsaved work first.':'Money MM ကို ဖုန်းပင်မမျက်နှာပြင်မှာ ထည့်သုံးနိုင်ပါပြီ။ Install Money MM.'}</p>{!offline&&waiting&&<button onClick={()=>{waiting.postMessage({type:'ACTIVATE_UPDATE'});setWaiting(null);setDismissed(true);}}>Update / အပ်ဒိတ်</button>}{!offline&&install&&!waiting&&<button onClick={async()=>{await install.prompt();await install.userChoice;setInstall(null);}}>Install / ထည့်သုံးရန်</button>}{!offline&&<button aria-label="Dismiss app status" onClick={()=>setDismissed(true)}>×</button>}</aside>;
}
