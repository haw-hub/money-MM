import {it,expect,vi,afterEach} from 'vitest';
const mocks=vi.hoisted(()=>({createWorker:vi.fn()}));
vi.mock('tesseract.js',()=>({createWorker:mocks.createWorker}));
vi.mock('@/lib/receipts/image',()=>({receiptCanvas:async()=>document.createElement('canvas')}));
import {scanReceipt,type ScanControl} from '@/lib/receipts/scan';
afterEach(()=>vi.clearAllMocks());
it('AUDIT-F02: cancellation cannot terminate a worker until initialization resolves',async()=>{
 let finish:(worker:unknown)=>void=()=>{};
 const terminate=vi.fn().mockResolvedValue(undefined);
 mocks.createWorker.mockReturnValue(new Promise(resolve=>{finish=resolve;}));
 const control:ScanControl={cancel:()=>{}};
 const pending=scanReceipt(new File(['synthetic'],'r.png'), 'eng',()=>{},control);
 const rejected=expect(pending).rejects.toThrow('RECEIPT_CANCELLED');
 await vi.waitFor(()=>expect(mocks.createWorker).toHaveBeenCalledOnce());
 control.cancel();await rejected;
 expect(terminate).not.toHaveBeenCalled();
 // Cleanup is eventual, contingent on createWorker resolving. A permanently
 // stalled initializer cannot supply its handle to the application at all.
 finish({terminate,recognize:vi.fn()});
 await vi.waitFor(()=>expect(terminate).toHaveBeenCalledOnce());
});
