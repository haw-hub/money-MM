import {receiptCanvas} from './image';
export interface ScanControl {cancel:()=>void}

// Own the native handle from creation, including stalled initialization. The
// protocol follows the lockfile-pinned Tesseract v7 createWorker implementation;
// its high-level API exposes its handle too late for reliable cancellation.
export async function scanReceipt(file:File,language:'eng'|'eng+mya',progress:(n:number)=>void,control:ScanControl){
 let canvas:HTMLCanvasElement|undefined,worker:Worker|undefined,cancelled=false;
 let rejectCancel:(error:Error)=>void=()=>{};
 const cancellation=new Promise<never>((_,reject)=>{rejectCancel=reject;});
 void cancellation.catch(()=>undefined);
 const stop=()=>{worker?.terminate();worker=undefined;};
 control.cancel=()=>{cancelled=true;stop();rejectCancel(new Error('RECEIPT_CANCELLED'));};
 const timeout=setTimeout(()=>control.cancel(),60000);
 try{
  const decoding=receiptCanvas(file);
  void decoding.then(late=>{if(cancelled){late.width=0;late.height=0;}},()=>undefined);
  canvas=await Promise.race([decoding,cancellation]);
  if(cancelled)throw new Error('RECEIPT_CANCELLED');
  worker=new Worker('/ocr/v7/worker.min.js');
  let sequence=0;
  const job=(action:string,payload:object)=>new Promise<unknown>((resolve,reject)=>{
   const jobId=`receipt-${++sequence}`;
   worker!.onerror=()=>reject(new Error('RECEIPT_UNAVAILABLE'));
   worker!.onmessageerror=()=>reject(new Error('RECEIPT_UNAVAILABLE'));
   worker!.onmessage=({data})=>{
    if(cancelled)return;
    if(data.status==='progress'){
     const value=data.data?.progress;
     if(typeof value==='number'&&Number.isFinite(value))progress(Math.round(Math.max(0,Math.min(1,value))*100));
    }else if(data.jobId===jobId){
     if(data.status==='resolve')resolve(data.data);
     else if(data.status==='reject')reject(new Error('RECEIPT_UNAVAILABLE'));
    }
   };
   worker!.postMessage({workerId:'receipt',jobId,action,payload});
  });
  const run=(action:string,payload:object)=>Promise.race([job(action,payload),cancellation]);
  await run('load',{options:{lstmOnly:true,corePath:'/ocr/v7',logging:false}});
  await run('loadLanguage',{langs:language,options:{langPath:'/ocr/v7',cacheMethod:'none',gzip:true,lstmOnly:true}});
  await run('initialize',{langs:language,oem:1,config:{}});
  const pixels=await Promise.race([new Promise<Blob>((resolve,reject)=>canvas!.toBlob(blob=>blob?resolve(blob):reject(new Error('RECEIPT_UNAVAILABLE')),'image/png')),cancellation]);
  const image=new Uint8Array(await Promise.race([pixels.arrayBuffer(),cancellation]));
  if(cancelled)throw new Error('RECEIPT_CANCELLED');
  const result=await run('recognize',{image,options:{},output:{text:true}}) as {text:string;confidence:number};
  if(typeof result.text!=='string'||!Number.isFinite(result.confidence))throw new Error('RECEIPT_UNAVAILABLE');
  return {text:result.text.slice(0,3000),confidence:Math.round(result.confidence)};
 }finally{
  cancelled=true;clearTimeout(timeout);stop();
  if(canvas){canvas.width=0;canvas.height=0;}
  control.cancel=()=>{};
 }
}
