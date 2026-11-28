'use client';

import Link, {useLinkStatus} from 'next/link';
import {usePathname} from 'next/navigation';
import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {Bot,CalendarDays,ChartNoAxesCombined,Home,Menu,ReceiptText,Settings,Target,WalletCards,X} from 'lucide-react';

type Identity={language:'my'|'en';name:string};
const fallback:Identity={language:'my',name:''};
const IdentityContext=createContext<{identity:Identity;setIdentity:(value:Identity)=>void}>({identity:fallback,setIdentity:()=>{}});
export const appDestinations=[
 {href:'/app',my:'ပင်မ',en:'Home',Icon:Home},
 {href:'/app/records',my:'ငွေဝင်ထွက်',en:'Records',Icon:ReceiptText},
 {href:'/app/wallets',my:'ပိုက်ဆံအိတ်',en:'Wallets',Icon:WalletCards},
 {href:'/app/planning',my:'အစီအစဉ်',en:'Planning',Icon:Target},
 {href:'/app/ai',my:'AI အကူ',en:'AI Assistant',Icon:Bot},
 {href:'/app/reports',my:'အစီရင်ခံစာ',en:'Reports',Icon:ChartNoAxesCombined},
 {href:'/app/calendar',my:'ပြက္ခဒိန်',en:'Calendar',Icon:CalendarDays},
 {href:'/app/settings',my:'သတ်မှတ်ချက်များ',en:'Settings',Icon:Settings},
] as const;
const primary=new Set(['/app','/app/records','/app/planning','/app/ai']);
const active=(pathname:string,href:string)=>href==='/app'?pathname===href:pathname===href||pathname.startsWith(href+'/');

// Only display metadata is retained in this mounted layout. Never balances,
// tokens, ledger payloads, browser storage or a cross-account data cache.
export function AppIdentity({language,name}:Identity){
 const {setIdentity}=useContext(IdentityContext);
 useEffect(()=>{setIdentity({language,name});},[language,name,setIdentity]);
 return null;
}
function LinkHint(){const {pending}=useLinkStatus();return <span aria-hidden="true" className={`app-link-hint${pending?' pending':''}`}/>;}

export function AppShell({children}:{children:ReactNode}){
 const [identity,setIdentity]=useState<Identity>(fallback),pathname=usePathname()??'/app',menu=useRef<HTMLDialogElement>(null),my=identity.language==='my';
 useEffect(()=>{menu.current?.close();},[pathname]);
 function destination(item:typeof appDestinations[number]){
  const selected=active(pathname,item.href);
  return <Link key={item.href} href={item.href} aria-current={selected?'page':undefined} className={selected?'selected':undefined} onNavigate={()=>menu.current?.close()}><item.Icon size={20} aria-hidden="true"/><span>{my?item.my:item.en}</span><LinkHint/></Link>;
 }
 return <IdentityContext.Provider value={{identity,setIdentity}}><div className="account-app-shell" lang={identity.language}>
  <a className="app-skip-link" href="#app-page-content">{my?'စာမျက်နှာအကြောင်းအရာသို့':'Skip to content'}</a>
  <aside className="app-sidebar"><Link className="account-brand" href="/app"><span className="brand-mark">MM</span>Money MM</Link><nav aria-label={my?'ပင်မမီနူး':'Primary navigation'}>{appDestinations.map(destination)}</nav><div className="app-user"><div className="avatar" aria-hidden="true">{identity.name.slice(0,1)||'M'}</div><span>{identity.name||'Money MM'}</span></div></aside>
  <div id="app-page-content" className="app-page-content" tabIndex={-1}>{children}</div>
  <nav className="app-bottom-nav" aria-label={my?'မိုဘိုင်းမီနူး':'Mobile navigation'}>{appDestinations.filter(item=>primary.has(item.href)).map(destination)}<button type="button" className={!primary.has(pathname)?'selected':undefined} aria-haspopup="dialog" onClick={()=>menu.current?.showModal()}><Menu size={20} aria-hidden="true"/><span>{my?'နောက်ထပ်':'More'}</span></button></nav>
  <dialog ref={menu} className="app-menu-dialog" aria-labelledby="app-menu-title"><div className="dialog-heading"><h2 id="app-menu-title">{my?'စာမျက်နှာအားလုံး':'All pages'}</h2><button type="button" className="icon-button" aria-label={my?'မီနူးပိတ်ရန်':'Close menu'} onClick={()=>menu.current?.close()}><X size={20}/></button></div><nav aria-label={my?'စာမျက်နှာအားလုံး':'All pages'}>{appDestinations.map(destination)}</nav></dialog>
 </div></IdentityContext.Provider>;
}

export function RouteSkeleton(){
 const {identity}=useContext(IdentityContext),pathname=usePathname()??'/app',my=identity.language==='my';
 const item=appDestinations.find(item=>active(pathname,item.href));
 return <main className="route-skeleton" aria-busy="true" lang={identity.language}><h1>{item?(my?item.my:item.en):'Money MM'}</h1><p className="sr-only" role="status">{my?'စာရင်းများ တင်နေပါသည်':'Loading page data'}</p><div className="route-skeleton-hero" aria-hidden="true"/><div className="route-skeleton-grid" aria-hidden="true"><div/><div/><div/></div></main>;
}
