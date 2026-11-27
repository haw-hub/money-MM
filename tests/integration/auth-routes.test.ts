import { beforeEach, describe, expect, it, vi } from "vitest";
const client = vi.hoisted(() => ({
  auth: { getUser: vi.fn(), signInWithPassword: vi.fn(), signUp: vi.fn(), signOut: vi.fn(), resetPasswordForEmail: vi.fn(), updateUser: vi.fn() },
  rpc: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => client }));
vi.mock("@/lib/supabase/config", () => ({ supabaseConfig: () => ({url:"http://example.test",key:"test-publishable-key"}) }));
import { POST as auth } from "@/app/api/auth/[action]/route";
import { POST as onboarding } from "@/app/api/onboarding/route";
import { PATCH as profile } from "@/app/api/profile/route";
function request(path: string, body: object) { return new Request(`http://localhost${path}`,{method:"POST",headers:{origin:"http://localhost","content-type":"application/json"},body:JSON.stringify(body)}); }
function call(action:string,body:object={}) { return auth(request(`/api/auth/${action}`,body),{params:Promise.resolve({action})}); }
describe("API authorization with mocked Supabase transport (not live Auth)", () => {
  beforeEach(() => { vi.clearAllMocks(); client.auth.getUser.mockResolvedValue({data:{user:null},error:null}); });
  it("rejects unauthenticated onboarding",async () => { expect((await onboarding(request("/api/onboarding",{}))).status).toBe(401); expect(client.rpc).not.toHaveBeenCalled(); });
  it("rejects unauthenticated profile changes",async () => { expect((await profile(request("/api/profile",{}))).status).toBe(401); });
  it.each(["logout","delete-account","update-password"])("rejects unauthenticated %s",async action => { expect((await call(action)).status).toBe(401); });
  it("rejects an identity injection before calling the database",async () => {
    client.auth.getUser.mockResolvedValue({data:{user:{id:"user-a"}},error:null});
    const response = await onboarding(request("/api/onboarding",{user_id:"user-b"}));
    expect(response.status).toBe(400); expect(client.rpc).not.toHaveBeenCalled();
  });
  it("requires reauthentication before account deletion",async () => {
    client.auth.getUser.mockResolvedValue({data:{user:{id:"user-a",email:"a@example.com"}},error:null});
    client.auth.signInWithPassword.mockResolvedValue({data:{user:null},error:{message:"secret provider details"}});
    const response = await call("delete-account",{confirmation:"DELETE",password:"wrong"});
    expect(response.status).toBe(403); expect(client.rpc).not.toHaveBeenCalled();
    expect(await response.text()).not.toContain("secret provider details");
  });
  it("registers with a same-origin confirmation callback",async () => {
    client.auth.signUp.mockResolvedValue({data:{session:null},error:null});
    const response = await call("register",{email:"new@example.com",password:"long-enough-password"});
    expect(response.status).toBe(200);
    expect(client.auth.signUp).toHaveBeenCalledWith(expect.objectContaining({options:{emailRedirectTo:"http://localhost/auth/callback"}}));
    expect((await response.json()).redirect).toBeNull();
  });
  it("onboarding forwards only validated financial preferences and no caller ID",async () => {
    client.auth.getUser.mockResolvedValue({data:{user:{id:"user-a"}},error:null});
    client.rpc.mockResolvedValue({error:null});
    const payload={display_name:"A",language:"my",currency:"MMK",timezone:"Asia/Yangon",monthly_income_estimate:0,salary_day:null,budget_method:"custom",wallets:[]};
    expect((await onboarding(request("/api/onboarding",payload))).status).toBe(200);
    expect(client.rpc).toHaveBeenCalledWith("complete_onboarding",{payload});
  });
});
