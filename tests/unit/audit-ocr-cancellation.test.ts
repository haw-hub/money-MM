import {it,expect,vi,afterEach,beforeEach} from 'vitest';
const mocks=vi.hoisted(()=>({decode:vi.fn()}));
vi.mock('@/lib/receipts/image',()=>({receiptCanvas:mocks.decode}));
import {scanReceipt,type ScanControl} from '@/lib/receipts/scan';
class NativeWorker {
 static instances:NativeWorker[]=[];
 onmessage:((event:{data:object})=>void)|null=null;
 onerror:(()=>void)|null=null;onmessageerror:(()=>void)|null=null;
 terminate=vi.fn();postMessage=vi.fn();
 constructor(){NativeWorker.instances.push(this);}
 answer(status='resolve',data:unknown={}){const job=this.postMessage.mock.lastCall![0];this.onmessage?.({data:{jobId:job.jobId,status,data}});}
}
let canvas:HTMLCanvasElement;
beforeEach(()=>{NativeWorker.instances=[];vi.stubGlobal('Worker',NativeWorker);canvas=document.createElement('canvas');mocks.decode.mockResolvedValue(canvas);vi.spyOn(canvas,'toBlob').mockImplementation(callback=>callback({arrayBuffer:async()=>new ArrayBuffer(4)} as Blob));});
afterEach(()=>{vi.useRealTimers();vi.restoreAllMocks();vi.clearAllMocks();vi.unstubAllGlobals();});
const start=()=>{const control:ScanControl={cancel:()=>{}};return {control,pending:scanReceipt(new File(['synthetic'],'r.png'),'eng+mya',()=>{},control)};};
it('AUDIT-F02: immediately terminates a permanently stalled initializer',async()=>{
 const {control,pending}=start();const rejected=expect(pending).rejects.toThrow('RECEIPT_CANCELLED');
 await vi.waitFor(()=>expect(NativeWorker.instances).toHaveLength(1));
 const worker=NativeWorker.instances[0];expect(worker.postMessage.mock.lastCall![0].action).toBe('load');
 control.cancel();expect(worker.terminate).toHaveBeenCalledOnce();await rejected;
 expect(canvas.width).toBe(0);expect(canvas.height).toBe(0);
});
it('the 60-second timeout terminates a hung worker without initialization resolving',async()=>{
 vi.useFakeTimers();const {pending}=start();const rejected=expect(pending).rejects.toThrow('RECEIPT_CANCELLED');
 await vi.advanceTimersByTimeAsync(60000);await rejected;expect(NativeWorker.instances[0].terminate).toHaveBeenCalledOnce();
});
it.each(['loadLanguage','initialize','recognize'])('cancels during %s and ignores late progress',async(action)=>{
 const progress=vi.fn(),control:ScanControl={cancel:()=>{}};
 const pending=scanReceipt(new File(['x'],'r.png'),'eng',progress,control);const rejected=expect(pending).rejects.toThrow('RECEIPT_CANCELLED');
 await vi.waitFor(()=>expect(NativeWorker.instances).toHaveLength(1));const worker=NativeWorker.instances[0];
 for(const step of ['load','loadLanguage','initialize']){if(step===action)break;worker.answer();await vi.waitFor(()=>expect(worker.postMessage.mock.lastCall![0].action).not.toBe(step));}
 expect(worker.postMessage.mock.lastCall![0].action).toBe(action);control.cancel();await rejected;
 worker.onmessage?.({data:{status:'progress',data:{progress:0.8}}});expect(progress).not.toHaveBeenCalled();expect(worker.terminate).toHaveBeenCalledOnce();
});
it('completion uses only decoded PNG pixels and releases the worker/canvas',async()=>{
 const {pending}=start();await vi.waitFor(()=>expect(NativeWorker.instances).toHaveLength(1));const worker=NativeWorker.instances[0];
 for(const step of ['load','loadLanguage','initialize']){expect(worker.postMessage.mock.lastCall![0].action).toBe(step);worker.answer();await vi.waitFor(()=>expect(worker.postMessage.mock.lastCall![0].action).not.toBe(step));}
 const payload=worker.postMessage.mock.lastCall![0].payload;expect(payload.image).toBeInstanceOf(Uint8Array);expect(payload).not.toHaveProperty('file');
 worker.answer('resolve',{text:'TOTAL 5000 MMK',confidence:89.6});await expect(pending).resolves.toEqual({text:'TOTAL 5000 MMK',confidence:90});expect(worker.terminate).toHaveBeenCalledOnce();expect(canvas.width).toBe(0);
});
it.each(['reject','error','messageerror'])('releases the worker on %s',async(kind)=>{
 const {pending}=start();const rejected=expect(pending).rejects.toThrow('RECEIPT_UNAVAILABLE');await vi.waitFor(()=>expect(NativeWorker.instances).toHaveLength(1));const worker=NativeWorker.instances[0];
 if(kind==='reject')worker.answer('reject');else if(kind==='error')worker.onerror?.();else worker.onmessageerror?.();await rejected;expect(worker.terminate).toHaveBeenCalledOnce();
});
it('cancellation while decoding never starts a worker and clears a late canvas',async()=>{
 let finish:(value:HTMLCanvasElement)=>void=()=>{};mocks.decode.mockReturnValue(new Promise(resolve=>{finish=resolve;}));
 const {control,pending}=start();const rejected=expect(pending).rejects.toThrow('RECEIPT_CANCELLED');control.cancel();await rejected;finish(canvas);await vi.waitFor(()=>expect(canvas.width).toBe(0));expect(NativeWorker.instances).toHaveLength(0);
});
