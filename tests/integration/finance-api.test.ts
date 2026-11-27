import {beforeEach,it,expect,vi,describe} from "vitest";
const client=vi.hoisted(()=>({auth:{getUser:vi.fn()},rpc:vi.fn()}));
vi.mock("@/lib/supabase/server",()=>({createClient:async()=>client}));
vi.mock("@/lib/supabase/config",()=>({supabaseConfig:()=>({url:"https://example.test",key:"test-only"})}));
import {POST} from "@/app/api/finance/route";
const id="10000000-0000-4000-8000-000000000001";
const mutation={operation:"entry.save",request_key:id,payload:{kind:"income",wallet_id:id,destination_wallet_id:null,category_id:id,refund_of:null,amount:"10000",description:"Salary",notes:"",occurred_on:"2026-11-26"}};
const request=(data:unknown=mutation,origin="http://localhost")=>new Request("http://localhost/api/finance",{method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify(data)});
describe("authenticated financial endpoint (mock provider transport)",()=>{
  beforeEach(()=>{vi.clearAllMocks();client.auth.getUser.mockResolvedValue({data:{user:{id:"a"}},error:null});client.rpc.mockResolvedValue({data:id,error:null});});
  it("rejects cross-origin writes",async()=>{expect((await POST(request(mutation,"https://evil.example"))).status).toBe(403);expect(client.rpc).not.toHaveBeenCalled();});
  it("rejects missing auth",async()=>{client.auth.getUser.mockResolvedValue({data:{user:null},error:null});expect((await POST(request())).status).toBe(401);});
  it("preserves idempotency key and uses the narrow financial RPC",async()=>{expect((await POST(request())).status).toBe(200);expect(client.rpc).toHaveBeenCalledWith("finance_mutate",mutation);});
  it("rejects user-id injection and fractional money",async()=>{for(const payload of [{...mutation.payload,user_id:"b"},{...mutation.payload,amount:"1.5"}])expect((await POST(request({...mutation,payload}))).status).toBe(400);expect(client.rpc).not.toHaveBeenCalled();});
  it("returns conflict for stale versions without leaking SQL",async()=>{client.rpc.mockResolvedValue({data:null,error:{code:"P0001",message:"STALE_VERSION secret detail"}});const result=await POST(request());expect(result.status).toBe(409);expect(await result.json()).toEqual({error:"STALE_VERSION"});});
  it("provides an honest missing-migration state",async()=>{client.rpc.mockResolvedValue({data:null,error:{code:"PGRST202",message:"missing"}});expect((await POST(request())).status).toBe(503);});
});
