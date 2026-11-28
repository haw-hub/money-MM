import {test,expect,type Page} from '@playwright/test';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
// Exercise the actual application scanner and decoder against the packaged v7
// runtime without a hosted account. Test-only injection uses the page's nonce;
// no debug endpoint or public application hook is shipped.
const scannerSource=['image','scan'].map(name=>ts.transpileModule(readFileSync(`src/lib/receipts/${name}.ts`,'utf8').replace(/^import .*;\n/gm,'').replace(/\bexport /g,''),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText).join('\n')+'\nwindow.__scanReceipt=scanReceipt;';
async function installScanner(page:Page){await page.evaluate(source=>{const script=document.createElement('script');script.nonce=document.querySelector<HTMLScriptElement>('script[nonce]')!.nonce;script.textContent=source;document.head.append(script);},scannerSource);}
test('same-origin OCR reads synthetic receipt pixels without outbound image requests',async({page})=>{
 await page.goto('/preview');
 await installScanner(page);
 const requests:{method:string;url:string}[]=[];
 page.on('request',r=>requests.push({method:r.method(),url:r.url()}));
 const text=await page.evaluate(async()=>{
  const canvas=document.createElement('canvas');canvas.width=900;canvas.height=300;
  const ctx=canvas.getContext('2d')!;ctx.fillStyle='white';ctx.fillRect(0,0,900,300);ctx.fillStyle='black';ctx.font='48px Arial';ctx.fillText('SAMPLE RECEIPT',40,80);ctx.fillText('TOTAL 5000 MMK',40,170);
  const blob=await new Promise<Blob>(resolve=>canvas.toBlob(blob=>resolve(blob!),'image/png'));
  const scan=(window as unknown as {__scanReceipt:(file:File,language:string,progress:(n:number)=>void,control:{cancel:()=>void})=>Promise<{text:string}>}).__scanReceipt;
  try{return (await scan(new File([blob],'synthetic.png',{type:'image/png'}),'eng+mya',()=>{},{cancel:()=>{}})).text;}finally{canvas.width=0;canvas.height=0;}
 });
 expect(text).toContain('5000');
 expect(requests.every(r=>r.method==='GET'&&new URL(r.url).origin==='http://127.0.0.1:3100')).toBe(true);
});
test('application scanner cancels while the native worker script is still loading',async({page})=>{
 await page.goto('/preview');await installScanner(page);
 await page.route('**/ocr/v7/worker.min.js',()=>{});
 const result=await page.evaluate(async()=>{
  const canvas=document.createElement('canvas');canvas.width=10;canvas.height=10;
  const blob=await new Promise<Blob>(resolve=>canvas.toBlob(blob=>resolve(blob!),'image/png'));
  const OriginalWorker=window.Worker;let terminated=0,started:()=>void=()=>{};
  const created=new Promise<void>(resolve=>{started=resolve;});
  window.Worker=class extends OriginalWorker {constructor(url:string|URL,options?:WorkerOptions){super(url,options);started();}terminate(){terminated++;super.terminate();}};
  const control={cancel:()=>{}};
  const scan=(window as unknown as {__scanReceipt:(file:File,language:string,progress:(n:number)=>void,control:{cancel:()=>void})=>Promise<{text:string}>}).__scanReceipt;
  try{const pending=scan(new File([blob],'synthetic.png',{type:'image/png'}),'eng',()=>{},control).then(()=>'',e=>(e as Error).message);await created;control.cancel();return {error:await pending,terminated};}finally{window.Worker=OriginalWorker;canvas.width=0;canvas.height=0;}
 });
 expect(result).toEqual({error:'RECEIPT_CANCELLED',terminated:1});
});
test('production CSP uses fresh nonces, permits hydration and blocks injected inline scripts',async({page,request})=>{
 const first=await request.get('/login'),second=await request.get('/login');
 const policy=first.headers()['content-security-policy'];
 expect(policy).toContain("frame-ancestors 'none'");expect(policy).not.toContain("'unsafe-eval'");
 expect(first.headers()['x-frame-options']).toBe('DENY');
 expect(policy.match(/'nonce-([^']+)'/)?.[1]).toBeTruthy();expect(policy).not.toBe(second.headers()['content-security-policy']);
 await page.goto('/login');
 const blocked=await page.evaluate(()=>{const script=document.createElement('script');script.textContent='window.__untrustedRan=true';document.head.append(script);return !(window as unknown as {__untrustedRan?:boolean}).__untrustedRan;});
 expect(blocked).toBe(true);
 const darkBefore=await page.locator('html').getAttribute('class');
 await page.getByRole('button',{name:'အလင်း / အမှောင် ပြောင်းရန်',exact:true}).click();
 await expect.poll(()=>page.locator('html').getAttribute('class')).not.toBe(darkBefore);
 await page.getByRole('button',{name:'English',exact:true}).click();await expect(page.getByRole('heading',{name:'Welcome back'})).toBeVisible();
});
test('PWA has install icons and a bilingual nonfinancial offline fallback',async({page,context,request})=>{
 const manifest=await (await request.get('/manifest.webmanifest')).json();
 expect(manifest.icons).toEqual(expect.arrayContaining([expect.objectContaining({sizes:'192x192'}),expect.objectContaining({sizes:'512x512'})]));
 await page.goto('/login');
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
 await page.reload();
 await context.setOffline(true);
 await page.goto('/app/reports');
 await expect(page.getByRole('heading',{name:'အင်တာနက် မရှိပါ'})).toBeVisible();
 await expect(page.getByText(/Unsaved entries are not queued/)).toBeVisible();
 await context.setOffline(false);
});
