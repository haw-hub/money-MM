import {afterEach,describe,it,expect,vi} from "vitest";
import type {ReactNode} from "react";
import {render,screen,cleanup,fireEvent} from "@testing-library/react";
vi.mock("next/navigation",()=>({useRouter:()=>({refresh:vi.fn()})}));
vi.mock("recharts",()=>({ResponsiveContainer:({children}:{children:ReactNode})=><div>{children}</div>,AreaChart:({children}:{children:ReactNode})=><div>{children}</div>,Area:()=>null,XAxis:()=>null,Tooltip:()=>null}));
import {FinanceWorkspace} from "@/components/finance/workspace";
import {summarize} from "@/lib/finance/engine";
import type {Snapshot} from "@/lib/finance/types";
const snapshot:Snapshot={wallets:[{id:"w",name:"Actual wallet",type:"cash",currency:"MMK",opening_balance:"100000",include_in_total:true,archived:false,color:"#7567F8",version:1}],transactions:[{id:"t",wallet_id:"w",destination_wallet_id:null,category_id:"c",refund_of:null,kind:"expense",amount:"7000",description:"Actual lunch",notes:"",occurred_on:"2026-11-26",version:1}],categories:[{id:"c",name:"Food",type:"expense"}]};
afterEach(cleanup);
describe("real-data dashboard presentation with an isolated fixture",()=>{
  it("renders supplied calculated values and descriptions, not the demo account",()=>{
    render(<FinanceWorkspace snapshot={snapshot} summary={summarize(snapshot,"2026-11-26")} today="2026-11-26" language="en" name="Test user"/>);
    expect(screen.getAllByText("93,000 MMK").length).toBeGreaterThan(0);expect(screen.getByText("Actual lunch")).toBeVisible();expect(screen.queryByText("Lunch at Feel")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Show or hide money"}));
    expect(screen.queryByText("93,000 MMK")).not.toBeInTheDocument();expect(screen.queryByText("7,000 MMK")).not.toBeInTheDocument();
  });
  it("renders meaningful empty state without fake transactions",()=>{
    const empty={...snapshot,transactions:[]};render(<FinanceWorkspace snapshot={empty} summary={summarize(empty,"2026-11-26")} today="2026-11-26" language="en" name="Test user" tab="records"/>);
    expect(screen.getByText("No records yet. Add your first income or expense.")).toBeVisible();expect(screen.getByRole("button",{name:"Previous"})).toBeDisabled();expect(screen.queryByText("Actual lunch")).not.toBeInTheDocument();
  });
});
