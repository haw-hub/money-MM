import { describe, expect, it } from "vitest";
import { credentialsSchema, onboardingSchema, deleteSchema } from "@/lib/validation/account";
import { allowRequest, sameOrigin } from "@/lib/security/http";
const valid = { display_name:"Min",language:"my",currency:"MMK",timezone:"Asia/Yangon",monthly_income_estimate:0,salary_day:null,budget_method:"custom",wallets:[] };
describe("account security and validation", () => {
  it("accepts skipping optional onboarding values", () => expect(onboardingSchema.safeParse(valid).success).toBe(true));
  it.each([-1,0.1,Number.MAX_SAFE_INTEGER,NaN])("rejects invalid money %s", amount => expect(onboardingSchema.safeParse({...valid,monthly_income_estimate:amount}).success).toBe(false));
  it("rejects client-supplied identity", () => expect(onboardingSchema.safeParse({...valid,user_id:"attacker"}).success).toBe(false));
  it("requires valid timezone", () => expect(onboardingSchema.safeParse({...valid,timezone:"wrong"}).success).toBe(false));
  it("requires a long new password", () => expect(credentialsSchema.safeParse({email:"a@example.com",password:"short"}).success).toBe(false));
  it("requires explicit deletion confirmation", () => expect(deleteSchema.safeParse({confirmation:"yes",password:"password"}).success).toBe(false));
  it("rejects missing or foreign Origin on cookie-authenticated writes", () => {
    expect(sameOrigin(new Request("https://money.example/api/profile"))).toBe(false);
    expect(sameOrigin(new Request("https://money.example/api/profile",{headers:{origin:"https://evil.example"}}))).toBe(false);
    expect(sameOrigin(new Request("https://money.example/api/profile",{headers:{origin:"https://money.example"}}))).toBe(true);
  });
  it("limits requests and resets the window", () => {
    expect(allowRequest("unit-test",1,100)).toBe(true);
    expect(allowRequest("unit-test",1,101)).toBe(false);
    expect(allowRequest("unit-test",1,60200)).toBe(true);
  });
});
