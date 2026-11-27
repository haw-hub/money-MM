import {describe,it,expect} from "vitest";
import {entryInput,mutationSchema,walletInput} from "@/lib/validation/finance";
import {csvCell,filterRecords,recordsCsv} from "@/lib/finance/records";
const id="10000000-0000-4000-8000-000000000001";
const input={kind:"expense",wallet_id:id,destination_wallet_id:null,category_id:id,refund_of:null,amount:"1000",description:"Lunch",notes:"",occurred_on:"2026-11-26"};
describe("financial mutation schemas and export safety",()=>{
  it.each(["0","-1","0.1","NaN","1000000000001","=SUM(1)",""])("rejects invalid expense amount %s",amount=>expect(entryInput.safeParse({...input,amount}).success).toBe(false));
  it("rejects negative opening funds and malformed input without throwing",()=>{for(const amount of ["-1","invalid",""])expect(walletInput.safeParse({name:"Cash",type:"cash",opening_balance:amount,include_in_total:true,color:"#7567F8"}).success).toBe(false);});
  it("rejects forged identities",()=>expect(mutationSchema.safeParse({operation:"entry.save",payload:{...input,user_id:id},request_key:id}).success).toBe(false));
  it("rejects invalid dates and non-leap February 29",()=>expect(entryInput.safeParse({...input,occurred_on:"2026-02-29"}).success).toBe(false));
  it("rejects same-wallet transfers",()=>expect(entryInput.safeParse({...input,kind:"transfer",category_id:null,destination_wallet_id:id}).success).toBe(false));
  it("requires a linked expense on refunds",()=>expect(entryInput.safeParse({...input,kind:"refund"}).success).toBe(false));
  it("escapes spreadsheet formulas and double-quotes",()=>{expect(csvCell('=HYPERLINK("bad")')).toBe('"\'=HYPERLINK(""bad"")"');expect(csvCell("@SUM(A1)")).toBe('"\'@SUM(A1)"');});
  it("also protects formula text after whitespace/newlines",()=>{expect(csvCell("  =1+1")).toBe('"\'  =1+1"');expect(csvCell("\n=1+1").startsWith('"\'')).toBe(true);});
  it("filters both sides of a transfer and searches notes",()=>{
    const transfer={...input,id,kind:"transfer" as const,destination_wallet_id:"destination",version:1};
    const filters={search:"Lunch",wallet:"destination",category:"",kind:"transfer",from:"2026-11-01",to:"2026-11-30",sort:"newest"};
    expect(filterRecords([transfer],filters)).toHaveLength(1);
    expect(filterRecords([transfer],{...filters,to:"2026-11-25"})).toHaveLength(0);
    expect(recordsCsv([transfer],new Map(),new Map())).toContain("Lunch");
  });
});
