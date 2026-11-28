import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()})}));
import {AIWorkspace} from '@/components/ai/workspace';
import type {PlanningSnapshot} from '@/lib/finance/planning';
const id='10000000-0000-4000-8000-000000000001',category='10000000-0000-4000-8000-000000000002';
const snapshot:PlanningSnapshot={wallets:[{id,name:'Cash',type:'cash',currency:'MMK',opening_balance:'100000',include_in_total:true,archived:false,color:'#7567F8',version:1}],categories:[{id:category,name:'Food',type:'expense'}],transactions:[],plans:[],funds:[],occurrences:[],reads:[]};
const state={preferences:{allow_gemini:false,allow_groq:true,share_summary:true,save_history:false},used:0,limit:20,providers:['groq' as const],primary:'groq' as const,conversations:[]};
const entry={kind:'expense',wallet_id:id,destination_wallet_id:null,category_id:category,refund_of:null,amount:'5000',description:'Lunch',notes:'',occurred_on:'2026-11-27'};
const preview={ok:true,kind:'extract',id,items:[entry],usage:state};
const response=(body:object)=>({ok:true,json:async()=>body});
function show(config=state,language:'my'|'en'='en'){render(<AIWorkspace state={config} snapshot={snapshot} today="2026-11-27" language={language}/>);}
async function generate(){fireEvent.change(screen.getByLabelText('Question / transaction text'),{target:{value:'today Cash lunch 5000'}});fireEvent.click(screen.getByRole('button',{name:'Ask AI'}));await screen.findByRole('heading',{name:'Unconfirmed proposal'});}
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('unconfigured AI is honest and manual finance remains available',()=>{show({...state,providers:[]});expect(screen.getByRole('button',{name:'Ask AI'})).toBeDisabled();expect(screen.getByRole('link',{name:'Manual records'})).toHaveAttribute('href','/app/records');expect(screen.getByText(/No verified free-tier provider/)).toBeVisible();});
it('Myanmar privacy and composer labels render without keys or fake responses',()=>{show(state,'my');expect(screen.getByRole('heading',{name:'AI ငွေစာရင်းအကူ'})).toBeVisible();expect(screen.getByText(/ကိုယ်ရေးအချက်အလက် ပို့ခွင့်မပြုလို့ ဒီအက်ပ်မှာ ပိတ်ထားပါတယ်/)).toBeInTheDocument();expect(screen.getByRole('button',{name:'စာရေးပြီး စာရင်းထည့်ရန်'})).toBeVisible();});
it('extraction preview is editable and never auto-confirms',async()=>{const fetch=vi.fn().mockResolvedValue(response(preview));vi.stubGlobal('fetch',fetch);show();await generate();expect(fetch).toHaveBeenCalledTimes(1);expect(JSON.parse(fetch.mock.calls[0][1].body).action).toBe('generate');fireEvent.change(screen.getByLabelText('Amount (MMK)'),{target:{value:'6000'}});fireEvent.click(screen.getByRole('button',{name:'Discard proposal'}));expect(fetch).toHaveBeenCalledTimes(1);});
it('only explicit confirmation submits the edited preview',async()=>{const fetch=vi.fn().mockResolvedValueOnce(response(preview)).mockResolvedValueOnce(response({ok:true,id}));vi.stubGlobal('fetch',fetch);show();await generate();fireEvent.change(screen.getByLabelText('Amount (MMK)'),{target:{value:'6000'}});fireEvent.click(screen.getByRole('button',{name:'Review complete — confirm and save'}));await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(2));expect(JSON.parse(fetch.mock.calls[1][1].body)).toMatchObject({action:'confirm',payload:{confirmed:true,items:[{amount:'6000'}]}});await screen.findByText('Saved. Balances and budgets recalculated.');});
it('uncertain confirmation freezes edits and preserves exact retry body/key',async()=>{const fetch=vi.fn().mockResolvedValueOnce(response(preview)).mockRejectedValueOnce(new TypeError('Network')).mockResolvedValueOnce(response({ok:true,id}));vi.stubGlobal('fetch',fetch);show();await generate();fireEvent.click(screen.getByRole('button',{name:'Review complete — confirm and save'}));await screen.findByRole('button',{name:'Retry identical request'});expect(screen.getByLabelText('Amount (MMK)')).toBeDisabled();fireEvent.click(screen.getByRole('button',{name:'Retry identical request'}));await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(3));expect(fetch.mock.calls[1][1].body).toBe(fetch.mock.calls[2][1].body);});
it('budget proposal remains an unconfirmed non-ledger plan',async()=>{const budget={kind:'budget',name:'Food',amount:'20000',category_id:category,wallet_id:null,funding_id:null,due_on:'2026-11-01',frequency:'monthly',entry_kind:'expense',active:true};const fetch=vi.fn().mockResolvedValue(response({ok:true,kind:'budget',id,items:[budget],reasons:['A suggested limit.'],usage:state}));vi.stubGlobal('fetch',fetch);show();fireEvent.click(screen.getByRole('button',{name:'Budget proposal'}));fireEvent.change(screen.getByLabelText('Question / transaction text'),{target:{value:'Propose a budget'}});fireEvent.click(screen.getByRole('button',{name:'Ask AI'}));await screen.findByText('A suggested limit.');expect(fetch).toHaveBeenCalledTimes(1);expect(screen.getByRole('button',{name:'Review complete — confirm and save'})).toBeVisible();});
it('follow-ups share no history by default, then only displayed excerpts after explicit opt-in',async()=>{
 const fetch=vi.fn().mockResolvedValue(response({kind:'chat',answer:'Use Records to create a transfer.',id:null,usage:state}));vi.stubGlobal('fetch',fetch);show();
 fireEvent.click(screen.getByRole('button',{name:'Financial chat'}));
 const composer=screen.getByLabelText('Question / transaction text');
 fireEvent.change(composer,{target:{value:'How do I move money between my wallets?'}});fireEvent.click(screen.getByRole('button',{name:'Ask AI'}));
 await screen.findAllByText('Use Records to create a transfer.');expect(composer).toHaveValue('');
 const share=screen.getByRole('checkbox',{name:'Include the displayed recent excerpts with this question to Groq'});expect(share).not.toBeChecked();
 expect(JSON.parse(fetch.mock.calls[0][1].body).payload).not.toHaveProperty('recent_messages');
 fireEvent.click(share);fireEvent.change(composer,{target:{value:'Explain that form.'}});fireEvent.click(screen.getByRole('button',{name:'Ask AI'}));
 await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(2));
 expect(JSON.parse(fetch.mock.calls[1][1].body).payload).toMatchObject({share_recent:true,recent_messages:[{role:'user',content:'How do I move money between my wallets?'},{role:'assistant',content:'Use Records to create a transfer.'}]});
 await waitFor(()=>expect(screen.getByRole('button',{name:'New conversation'})).toBeEnabled());expect(share).not.toBeChecked();fireEvent.click(screen.getByRole('button',{name:'New conversation'}));
 expect(screen.queryByRole('checkbox',{name:/Include the displayed/})).not.toBeInTheDocument();expect(screen.queryByText('Use Records to create a transfer.')).not.toBeInTheDocument();
});
it('clearly identifies local app help as unsaved and not a cloud/quota request',async()=>{
 const fetch=vi.fn().mockResolvedValue(response({kind:'chat',source:'app-guide',answer:'Verified app instructions.',id:null,usage:state}));vi.stubGlobal('fetch',fetch);show();fireEvent.click(screen.getByRole('button',{name:'Financial chat'}));
 fireEvent.change(screen.getByLabelText('Question / transaction text'),{target:{value:'How do I use this app?'}});fireEvent.click(screen.getByRole('button',{name:'Ask AI'}));
 await screen.findByRole('status');expect(screen.getByRole('status')).toHaveTextContent('no cloud request or quota used');expect(screen.getByRole('status')).toHaveTextContent('not saved to history');
 expect(fetch).toHaveBeenCalledTimes(1);
});
it('allows local app instructions without a configured provider or cloud/summary consent, but still blocks financial inference',()=>{
 show({...state,providers:[],preferences:{allow_gemini:false,allow_groq:false,share_summary:false,save_history:false}});
 fireEvent.click(screen.getByRole('button',{name:'How do I use this app?'}));expect(screen.getByRole('button',{name:'Ask AI'})).toBeEnabled();
 fireEvent.click(screen.getByRole('button',{name:'How much can I spend?'}));expect(screen.getByRole('button',{name:'Ask AI'})).toBeDisabled();
});
it('explains a provider rate limit distinctly without retrying the question automatically',async()=>{
 const fetch=vi.fn().mockResolvedValue({ok:false,json:async()=>({error:'AI_PROVIDER_RATE_LIMITED'})});vi.stubGlobal('fetch',fetch);show();
 fireEvent.click(screen.getByRole('button',{name:'How much can I spend?'}));fireEvent.click(screen.getByRole('button',{name:'Ask AI'}));
 const alert=await screen.findByRole('alert');expect(alert).toHaveTextContent('provider is rate-limited');expect(alert).toHaveTextContent('Manual records and local app help still work');expect(fetch).toHaveBeenCalledTimes(1);
});
const commandState={...state,command_version:1};
it('without migration capability old extraction still works while commands explain setup and block dispatch',()=>{
 const fetch=vi.fn();vi.stubGlobal('fetch',fetch);show();expect(screen.getByRole('button',{name:'Extract records'})).toHaveAttribute('aria-pressed','true');
 fireEvent.click(screen.getByRole('button',{name:'Control with AI'}));fireEvent.change(screen.getByLabelText('Question / transaction text'),{target:{value:'food 5000'}});
 expect(screen.getByText('Apply database migration 006 once to enable app commands. Existing features still work.')).toBeVisible();expect(screen.getByRole('button',{name:'Ask AI'})).toBeDisabled();expect(fetch).not.toHaveBeenCalled();
});
const commandResult={kind:'command',id,actions:[{operation:'saving.deposit',payload:{wallet_id:id,destination_wallet_id:null,amount:'60000',occurred_on:'2026-11-27',name:'Savings'}}],summaries:['Cash → Savings (new wallet) · 60,000 MMK. Not an expense.'],assumptions:['Using default wallet Cash.','No date specified: using 2026-11-27.'],question:'',usage:commandState};
it('command mode discloses defaults and previews savings without auto-saving',async()=>{
 const fetch=vi.fn().mockResolvedValue(response(commandResult));vi.stubGlobal('fetch',fetch);show(commandState);
 expect(screen.getByRole('button',{name:'Control with AI'})).toHaveAttribute('aria-pressed','true');
 fireEvent.change(screen.getByLabelText('Question / transaction text'),{target:{value:'save 60000'}});fireEvent.click(screen.getByRole('button',{name:'Ask AI'}));
 await screen.findByRole('heading',{name:'Review proposed changes'});expect(fetch).toHaveBeenCalledTimes(1);expect(JSON.parse(fetch.mock.calls[0][1].body).payload).toMatchObject({task:'command',preferred_wallet:id});
 expect(screen.getByText('Using default wallet Cash.')).toBeVisible();expect(screen.getByText(/Not an expense/)).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:'Confirm changes'}));await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(2));expect(JSON.parse(fetch.mock.calls[1][1].body)).toMatchObject({action:'confirm',payload:{kind:'command',confirmed:true,actions:commandResult.actions}});
});
it('typing cancel invalidates an unconfirmed command rather than calling the model or saving finances',async()=>{
 const fetch=vi.fn().mockResolvedValueOnce(response(commandResult)).mockResolvedValueOnce(response({ok:true}));vi.stubGlobal('fetch',fetch);show(commandState);
 fireEvent.change(screen.getByLabelText('Question / transaction text'),{target:{value:'save 60000'}});fireEvent.click(screen.getByRole('button',{name:'Ask AI'}));await screen.findByRole('heading',{name:'Review proposed changes'});
 fireEvent.change(screen.getByLabelText('Question / transaction text'),{target:{value:'cancel'}});fireEvent.click(screen.getByRole('button',{name:'Ask AI'}));await screen.findByText('Unconfirmed changes discarded; no records changed.');
 expect(fetch).toHaveBeenCalledTimes(2);expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({action:'discard',payload:{draft_id:id}});expect(screen.queryByRole('button',{name:'Confirm changes'})).not.toBeInTheDocument();
});
it('uncertain command confirmation freezes discard/edit and retries the exact same command receipt',async()=>{
 const fetch=vi.fn().mockResolvedValueOnce(response(commandResult)).mockRejectedValueOnce(new TypeError('Network')).mockResolvedValueOnce(response({ok:true}));vi.stubGlobal('fetch',fetch);show(commandState);
 fireEvent.change(screen.getByLabelText('Question / transaction text'),{target:{value:'save 60000'}});fireEvent.click(screen.getByRole('button',{name:'Ask AI'}));await screen.findByRole('heading',{name:'Review proposed changes'});fireEvent.click(screen.getByRole('button',{name:'Confirm changes'}));
 await screen.findByRole('button',{name:'Retry identical request'});expect(screen.getByRole('button',{name:'Discard changes'})).toBeDisabled();expect(screen.getByLabelText('Default wallet')).toBeDisabled();
 fireEvent.click(screen.getByRole('button',{name:'Retry identical request'}));await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(3));expect(fetch.mock.calls[2][1].body).toBe(fetch.mock.calls[1][1].body);
});
