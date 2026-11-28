import {it,expect} from 'vitest';
import {contentSecurityPolicy} from '@/lib/security/csp';
import {assertMmkExtraction} from '@/lib/ai/currency';
it('production blocks unnonced inline scripts/frames and allows local OCR WASM only',()=>{
 const policy=contentSecurityPolicy('synthetic-nonce');
 expect(policy).toContain("script-src 'self' 'nonce-synthetic-nonce' 'wasm-unsafe-eval'");
 expect(policy).not.toContain("'unsafe-eval'");expect(policy).not.toMatch(/script-src[^;]*'unsafe-inline'/);
 expect(policy).toContain("frame-ancestors 'none'");expect(policy).toContain("worker-src 'self'");expect(policy).toContain("connect-src 'self'");
});
it('only development adds JS eval and websocket connections',()=>{expect(contentSecurityPolicy('test',true)).toContain("'unsafe-eval'");expect(contentSecurityPolicy('test',true)).toContain('ws: wss:');});
it.each(['today Cash Food 5000 MMK','ဒီနေ့ Cash နဲ့ 5000 ကျပ် သုံးတယ်','today Cash Food 5000 kyat','Cash Food 5000K today'])('keeps ordinary MMK extraction supported: %s',text=>expect(()=>assertMmkExtraction(text)).not.toThrow());
