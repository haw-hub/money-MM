// @vitest-environment node
import {it,expect,vi,beforeEach} from 'vitest';
import {NextRequest} from 'next/server';
const mocked=vi.hoisted(()=>({claims:vi.fn(),user:vi.fn(),config:true}));
vi.mock('@supabase/ssr',()=>({createServerClient:(_url:string,_key:string,options:{cookies:{setAll:(values:unknown[])=>void}})=>{mocked.claims.mockImplementation(async()=>{options.cookies.setAll([{name:'test-session',value:'synthetic-refreshed',options:{httpOnly:true,sameSite:'lax',path:'/'}}]);return {data:{claims:{sub:'synthetic'}}};});return {auth:{getClaims:mocked.claims,getUser:mocked.user}};}}));
vi.mock('@/lib/supabase/config',()=>({supabaseConfig:()=>mocked.config?{url:'https://example.test',key:'public-test-key'}:null}));
import {proxy} from '@/proxy';
beforeEach(()=>{vi.clearAllMocks();mocked.config=true;});
it('proxy verifies/refreshes claims instead of adding another current-user fetch',async()=>{
 const response=await proxy(new NextRequest('http://localhost/app/ai'));
 expect(mocked.claims).toHaveBeenCalledOnce();expect(mocked.user).not.toHaveBeenCalled();expect(response.cookies.get('test-session')?.value).toBe('synthetic-refreshed');expect(response.cookies.get('test-session')?.httpOnly).toBe(true);
});
it('auth refresh preserves private caching and fresh CSP protections',async()=>{
 const a=await proxy(new NextRequest('http://localhost/app')),b=await proxy(new NextRequest('http://localhost/app'));
 expect(a.headers.get('cache-control')).toContain('private, no-store');expect(a.headers.get('x-frame-options')).toBe('DENY');
 expect(a.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");expect(a.headers.get('content-security-policy')).not.toBe(b.headers.get('content-security-policy'));
});
it('unconfigured auth never calls a remote provider or removes the security headers',async()=>{
 mocked.config=false;const result=await proxy(new NextRequest('http://localhost/login'));expect(mocked.claims).not.toHaveBeenCalled();expect(result.headers.get('x-frame-options')).toBe('DENY');
});
