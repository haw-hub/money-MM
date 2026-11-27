import {beforeEach,afterEach,describe,it,expect,vi} from "vitest";
import {render,screen,fireEvent,waitFor,cleanup} from "@testing-library/react";
import {FinanceEditor} from "@/components/finance/forms";
import {financeCopy} from "@/components/finance/copy";
import type {Snapshot} from "@/lib/finance/types";
const router=vi.hoisted(()=>({refresh:vi.fn()}));
vi.mock("next/navigation",()=>({useRouter:()=>router}));
const wallet="10000000-0000-4000-8000-000000000001",category="10000000-0000-4000-8000-000000000002";
const snapshot:Snapshot={wallets:[{id:wallet,name:"Cash",type:"cash",currency:"MMK",opening_balance:"100000",include_in_total:true,archived:false,color:"#7567F8",version:1}],categories:[{id:category,name:"Food",type:"expense"}],transactions:[]};
const saved=vi.fn();
beforeEach(()=>{vi.clearAllMocks();vi.stubGlobal("fetch",vi.fn().mockResolvedValue({ok:true,json:async()=>({ok:true})}));HTMLDialogElement.prototype.showModal=function(){this.setAttribute("open","");};HTMLDialogElement.prototype.close=function(){this.removeAttribute("open");};});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe("financial confirmation forms with mock network",()=>{
  it("only submits expense after explicit Save and preserves integer strings",async()=>{
    render(<FinanceEditor editor={{mode:"entry",kind:"expense"}} snapshot={snapshot} t={financeCopy.en} today="2026-11-26" my={false} onClose={vi.fn()} onSaved={saved}/>);
    expect(fetch).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Amount (MMK)"),{target:{value:"3500"}});fireEvent.change(screen.getByLabelText("Description"),{target:{value:"Lunch"}});
    fireEvent.click(screen.getByRole("button",{name:/^Save$/}));
    await waitFor(()=>expect(saved).toHaveBeenCalled());
    const body=JSON.parse(vi.mocked(fetch).mock.calls[0][1]!.body as string);
    expect(body.payload).toMatchObject({amount:"3500",wallet_id:wallet,category_id:category,kind:"expense"});expect(body.payload).not.toHaveProperty("user_id");expect(body.request_key).toMatch(/^[\da-f-]{36}$/);
  });
  it("network retry uses the identical idempotency key and frozen payload",async()=>{
    vi.mocked(fetch).mockRejectedValueOnce(new Error("network"));
    render(<FinanceEditor editor={{mode:"wallet"}} snapshot={snapshot} t={financeCopy.en} today="2026-11-26" my={false} onClose={vi.fn()} onSaved={saved}/>);
    fireEvent.change(screen.getByLabelText("Name"),{target:{value:"New wallet"}});fireEvent.click(screen.getByRole("button",{name:/^Save$/}));
    await screen.findByRole("button",{name:"Retry same request"});expect(screen.getByLabelText("Name")).toBeDisabled();
    fireEvent.click(screen.getByRole("button",{name:"Retry same request"}));await waitFor(()=>expect(saved).toHaveBeenCalled());
    expect(vi.mocked(fetch).mock.calls[0][1]!.body).toBe(vi.mocked(fetch).mock.calls[1][1]!.body);
  });
  it("cancel does not write any record",()=>{const close=vi.fn();render(<FinanceEditor editor={{mode:"wallet"}} snapshot={snapshot} t={financeCopy.en} today="2026-11-26" my={false} onClose={close} onSaved={saved}/>);fireEvent.click(screen.getByRole("button",{name:"Cancel"}));expect(close).toHaveBeenCalled();expect(fetch).not.toHaveBeenCalled();});
  it("refund requires an actual selected expense",async()=>{render(<FinanceEditor editor={{mode:"entry",kind:"refund"}} snapshot={snapshot} t={financeCopy.en} today="2026-11-26" my={false} onClose={vi.fn()} onSaved={saved}/>);fireEvent.change(screen.getByLabelText("Amount (MMK)"),{target:{value:"100"}});fireEvent.change(screen.getByLabelText("Description"),{target:{value:"Refund"}});const form=screen.getByRole("button",{name:/^Save$/}).closest("form")!;fireEvent.submit(form);await screen.findByRole("alert");expect(fetch).not.toHaveBeenCalled();});
  it("stale-version conflict is displayed and never changes local balances",async()=>{vi.mocked(fetch).mockResolvedValue({ok:false,json:async()=>({error:"STALE_VERSION"})} as Response);render(<FinanceEditor editor={{mode:"wallet"}} snapshot={snapshot} t={financeCopy.en} today="2026-11-26" my={false} onClose={vi.fn()} onSaved={saved}/>);fireEvent.change(screen.getByLabelText("Name"),{target:{value:"Cash two"}});fireEvent.click(screen.getByRole("button",{name:/^Save$/}));await screen.findByText("This record changed. Reload before editing.");expect(saved).not.toHaveBeenCalled();});
});
