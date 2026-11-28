// @vitest-environment node
import {beforeEach,it,expect,vi} from 'vitest';
const mocks=vi.hoisted(()=>({finance:vi.fn(),state:vi.fn(),user:vi.fn(),from:vi.fn()}));
vi.mock('server-only',()=>({}));
vi.mock('@/lib/auth/session',()=>({requireUser:mocks.user}));
vi.mock('@/lib/services/finance',()=>({loadFinance:mocks.finance}));
vi.mock('@/lib/services/ai',()=>({aiState:mocks.state}));
vi.mock('next/navigation',()=>({redirect:(path:string)=>{throw new Error(`REDIRECT:${path}`);},useRouter:()=>({refresh:()=>{}})}));
import AIPage from '@/app/app/ai/page';
import {getAccount,getAccountBasics} from '@/lib/services/account';
import {AccountIdentity} from '@/components/navigation/account-identity';
beforeEach(()=>{vi.clearAllMocks();mocks.user.mockResolvedValue({user:{id:'verified-owner'},supabase:{from:mocks.from}});mocks.from.mockImplementation((table:string)=>({select:()=>({eq:(_field:string,owner:string)=>{expect(owner).toBe('verified-owner');return {single:async()=>({data:table==='profiles'?{display_name:'Test',onboarding_completed_at:'2026-11-01'}:{language:'my',timezone:'Asia/Yangon',salary_day:null},error:null})};}})}));mocks.state.mockResolvedValue({preferences:{},used:0});});
it('settings and shell use the identical request-scoped loader with no unused wallet read',async()=>{
 expect(getAccount).toBe(getAccountBasics);expect(await getAccount()).toMatchObject({profile:{display_name:'Test'},settings:{language:'my'}});expect(mocks.from.mock.calls.map(c=>c[0])).toEqual(['profiles','user_settings']);
});
it('account metadata failures do not fabricate balances or bypass onboarding',async()=>{
 mocks.from.mockImplementation(()=>({select:()=>({eq:()=>({single:async()=>({data:null,error:{message:'unavailable'}})})})}));await expect(getAccount()).rejects.toThrow('Account data unavailable');expect(await AccountIdentity()).toBeNull();
});
it('unfinished onboarding is still enforced by the page account loader',async()=>{
 mocks.from.mockImplementation(()=>({select:()=>({eq:()=>({single:async()=>({data:{onboarding_completed_at:null},error:null})})})}));await expect(getAccount()).rejects.toThrow('REDIRECT:/onboarding');
});
it('AI state starts before the financial snapshot completes rather than waiting serially',async()=>{
 let finish:(value:unknown)=>void=()=>{};mocks.finance.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));const result=AIPage();await vi.waitFor(()=>expect(mocks.state).toHaveBeenCalledOnce());
 finish({migrationRequired:false,snapshot:{},today:'2026-11-29',language:'my'});expect((await result).props).toMatchObject({today:'2026-11-29',language:'my',state:{used:0}});
});
it('parallel AI-state failure is safely handled while finance migration remains authoritative',async()=>{
 mocks.finance.mockResolvedValue({migrationRequired:true});mocks.state.mockRejectedValue(new Error('private details'));expect((await AIPage()).type).toBe('main');
 mocks.finance.mockResolvedValue({migrationRequired:false});await expect(AIPage()).rejects.toThrow('AI settings could not be loaded');
});
