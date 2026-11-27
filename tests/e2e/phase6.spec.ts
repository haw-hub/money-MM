import {test,expect} from '@playwright/test';
test('same-origin OCR reads synthetic receipt pixels without outbound image requests',async({page})=>{
 await page.goto('/preview');
 await page.addScriptTag({url:'/ocr/v7/client.min.js'});
 const requests:{method:string;url:string}[]=[];
 page.on('request',r=>requests.push({method:r.method(),url:r.url()}));
 const text=await page.evaluate(async()=>{
  const canvas=document.createElement('canvas');canvas.width=900;canvas.height=300;
  const ctx=canvas.getContext('2d')!;ctx.fillStyle='white';ctx.fillRect(0,0,900,300);ctx.fillStyle='black';ctx.font='48px Arial';ctx.fillText('SAMPLE RECEIPT',40,80);ctx.fillText('TOTAL 5000 MMK',40,170);
  const runtime=(window as unknown as {Tesseract:{createWorker:(langs:string,oem:number,options:Record<string,unknown>)=>Promise<{recognize:(image:HTMLCanvasElement)=>Promise<{data:{text:string}}>;terminate:()=>Promise<void>}>}}).Tesseract;
  const worker=await runtime.createWorker('eng+mya',1,{workerPath:'/ocr/v7/worker.min.js',corePath:'/ocr/v7',langPath:'/ocr/v7',workerBlobURL:false,cacheMethod:'none'});
  try{return (await worker.recognize(canvas)).data.text;}finally{await worker.terminate();canvas.width=0;canvas.height=0;}
 });
 expect(text).toContain('5000');
 expect(requests.every(r=>r.method==='GET'&&new URL(r.url).origin==='http://127.0.0.1:3100')).toBe(true);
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
