import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({useRouter: () => router}));
import { ProfileForm } from "@/components/account/profile-form";
describe("onboarding form with mocked network", () => {
  beforeEach(() => { vi.clearAllMocks(); vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ok:true})); });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
  it("skips optional details and submits only the authenticated user's preferences", async () => {
    render(<ProfileForm onboarding/>);
    fireEvent.change(screen.getByLabelText("အမည်"),{target:{value:"Min"}});
    fireEvent.click(screen.getByRole("button",{name:"ရွေးချယ်ဖြည့်သည့်အချက်များကို ကျော်မည်"}));
    fireEvent.click(screen.getByRole("button",{name:"သိမ်းပြီး စတင်ရန်"}));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    const [,options] = vi.mocked(fetch).mock.calls[0];
    const body = JSON.parse(options!.body as string);
    expect(body).toMatchObject({display_name:"Min",monthly_income_estimate:0,salary_day:null,wallets:[]});
    expect(body).not.toHaveProperty("user_id");
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/app"));
  });
  it("shows validation errors instead of saving a blank profile",async () => {
    render(<ProfileForm onboarding/>);
    fireEvent.click(screen.getByRole("button",{name:"သိမ်းပြီး စတင်ရန်"}));
    await screen.findByRole("alert");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("switches labels and adds/removes optional opening wallets",async () => {
    render(<ProfileForm onboarding/>);
    fireEvent.change(screen.getByLabelText("ဘာသာစကား"),{target:{value:"en"}});
    expect(screen.getByLabelText("Display name")).toBeVisible();
    fireEvent.click(screen.getByRole("button",{name:"Add wallet"}));
    expect(screen.getByLabelText("Opening balance (MMK)")).toBeVisible();
    fireEvent.click(screen.getByRole("button",{name:"Remove"}));
    expect(screen.queryByLabelText("Opening balance (MMK)")).not.toBeInTheDocument();
  });
});
