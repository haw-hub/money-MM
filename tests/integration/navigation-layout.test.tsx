// @vitest-environment node
// Browser layout of actual React/CSS components with isolated fixtures. No
// public debug route, Auth bypass, user browser, hosted account or network data.
import {readFileSync,readdirSync} from 'node:fs';
import {renderToStaticMarkup} from 'react-dom/server';
import type {ComponentProps} from 'react';
import {it,expect,vi} from 'vitest';
import {chromium} from '@playwright/test';
const route=vi.hoisted(()=>({pathname:'/app'}));
vi.mock('next/navigation',()=>({usePathname:()=>route.pathname,useRouter:()=>({refresh:()=>{}})}));
vi.mock('next/link',()=>({default:({onNavigate,...props}:ComponentProps<'a'>&{onNavigate?:()=>void})=>{void onNavigate;return <a {...props}/>;},useLinkStatus:()=>({pending:false})}));
import {AppShell,RouteSkeleton} from '@/components/navigation/app-shell';
import {PlanningWorkspace} from '@/components/finance/planning';
import {AIWorkspace} from '@/components/ai/workspace';
import {FinanceWorkspace} from '@/components/finance/workspace';
import {ReportsWorkspace} from '@/components/reports/workspace';
import {ProfileForm} from '@/components/account/profile-form';
import {planningSummary,type PlanningSnapshot} from '@/lib/finance/planning';
const snapshot:PlanningSnapshot={wallets:[],transactions:[],categories:[],plans:[],funds:[],occurrences:[],reads:[],timezone:'Asia/Yangon',expected_income:'0'};
const today='2026-11-29',planning=planningSummary(snapshot,today);
const state={preferences:{allow_gemini:false,allow_groq:false,share_summary:false,save_history:false},used:0,limit:20,conversations:[],command_version:1,providers:[],primary:'groq' as const};
it.skipIf(process.env.RUN_NAV_LAYOUT!=='1')('actual shared chrome and every page fit seven widths in both themes',async()=>{
 // Use the real optimized build CSS/font files (run pnpm build first), not a
 // hand-authored lookalike or a public test fixture route.
 const css=readdirSync('.next/static/chunks').filter(name=>name.endsWith('.css')).map(name=>readFileSync('.next/static/chunks/'+name,'utf8')).join('\n').replace(/url\(\.\.\/media\/([^)]*\.woff2)\)/g,(_match,name:string)=>`url(data:font/woff2;base64,${readFileSync('.next/static/media/'+name).toString('base64')})`);
 const pages=[
  ['/app',<FinanceWorkspace key="home" snapshot={snapshot} summary={planning.summary} today={today} language="my" name="နမူနာ"/>],
  ['/app/records',<FinanceWorkspace key="records" snapshot={snapshot} summary={planning.summary} today={today} language="my" name="နမူနာ" tab="records"/>],
  ['/app/wallets',<FinanceWorkspace key="wallets" snapshot={snapshot} summary={planning.summary} today={today} language="my" name="နမူနာ" tab="wallets"/>],
  ['/app/planning',<PlanningWorkspace key="planning" snapshot={snapshot} planning={planning} today={today} language="my"/>],
  ['/app/ai',<AIWorkspace key="ai" state={state} snapshot={snapshot} today={today} language="my"/>],
  ['/app/reports',<ReportsWorkspace key="reports" snapshot={snapshot} today={today} language="my"/>],
  ['/app/calendar',<ReportsWorkspace key="calendar" snapshot={snapshot} today={today} language="my" initialTab="calendar"/>],
  ['/app/settings',<main key="settings" className="settings-page"><ProfileForm/></main>],
  ['/app/planning',<RouteSkeleton key="loading"/>],
 ] as const;
 const browser=await chromium.launch({headless:true});let checks=0;
 try{const page=await browser.newPage();await page.route('**/*',r=>r.abort());
  for(const theme of ['light','dark'])for(const width of [320,375,390,430,768,1024,1440])for(const [path,content] of pages){
   route.pathname=path;await page.setViewportSize({width,height:900});
   await page.setContent(`<!doctype html><html class="${theme==='dark'?'dark':''}" lang="my"><head><meta charset="utf-8"><style>${css}</style><style>body{--font-manrope:Manrope;--font-myanmar:'Noto Sans Myanmar'}</style></head><body>${renderToStaticMarkup(<AppShell>{content}</AppShell>)}</body></html>`);
   await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
   const result=await page.evaluate(()=>{
    const nav=document.querySelector<HTMLElement>(innerWidth<=767?'.app-bottom-nav':'.app-sidebar')!,main=document.querySelector<HTMLElement>('.app-page-content')!,box=nav.getBoundingClientRect();
    const targets=[...nav.querySelectorAll<HTMLElement>('a,button')].map(e=>e.getBoundingClientRect());
    return {fits:document.documentElement.scrollWidth<=innerWidth,visible:box.width>0&&box.height>0,fixed:getComputedStyle(nav).position==='fixed',withinViewport:box.bottom<=innerHeight+1,contentOffset:innerWidth<=767||main.getBoundingClientRect().left>=box.right,touchTargets:targets.every(r=>r.width>=44&&r.height>=44)};
   });
   expect(result,`${theme} ${width} ${path}`).toEqual({fits:true,visible:true,fixed:true,withinViewport:true,contentOffset:true,touchTargets:true});checks++;
   if(theme==='light'&&[320,1440].includes(width)&&['/app/planning','/app/ai'].includes(path)&&content.type!==RouteSkeleton)await page.screenshot({path:`artifacts/navigation-${path.endsWith('/ai')?'ai':'planning'}-${width}.png`});
  }
  console.info(JSON.stringify({isolatedBrowserLayoutChecks:checks}));
 }finally{await browser.close();}
},60000);
