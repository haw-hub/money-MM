import { test, expect } from "@playwright/test";
test("login handles missing credentials honestly and supports both languages", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText("Supabase ချိတ်ဆက်ရန် လိုအပ်နေပါသည်။")).toBeVisible();
  await expect(page.getByRole("button",{name:"အကောင့်ဝင်ရန်",exact:true})).toBeDisabled();
  await page.getByRole("button",{name:"English",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Welcome back"})).toBeVisible();
  await page.getByRole("link",{name:"Create account",exact:true}).click();
  await expect(page).toHaveURL(/\/register$/);
});
test("protected pages and reset reject unauthenticated requests", async ({ page }) => {
  for (const route of ["/app","/app/records","/app/wallets","/app/planning","/app/ai","/app/reports","/app/calendar","/app/settings","/onboarding","/reset-password"]) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/login$/);
  }
});
test("reset navigation and explicit preview work", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link",{name:"စကားဝှက် မေ့နေပါသလား။"}).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await page.getByRole("link",{name:"အက်ပ်ပုံစံ ကြည့်ရန်"}).click();
  await expect(page).toHaveURL(/\/preview$/);
  await expect(page.getByText("UI နမူနာ · Preview only")).toBeVisible();
});
test("callback rejects invalid tokens and external redirect injection", async ({ page }) => {
  await page.goto("/auth/callback?next=https://evil.example&code=invalid");
  await expect(page).toHaveURL(/\/login\?error=expired$/);
  await expect(page.getByRole("alert").filter({hasText:"လင့်ခ်"})).toBeVisible();
});
test("writes reject cross-site requests and unconfigured requests never succeed", async ({ request }) => {
  const denied = await request.post("/api/onboarding",{headers:{origin:"https://evil.example"},data:{}});
  expect(denied.status()).toBe(403);
  const unconfigured = await request.post("/api/auth/login",{headers:{origin:"http://127.0.0.1:3100"},data:{email:"test@example.com",password:"not-a-real-account"}});
  expect(unconfigured.status()).toBe(503);
});
test("mobile account UI fits all required widths and has no hydration errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror",error => errors.push(error.message));
  for (const width of [320,375,390,430,768,1024,1440]) {
    await page.setViewportSize({width,height:900});
    await page.goto("/login");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({path:`test-results/login-${width}.png`,fullPage:true});
  }
  expect(errors).toEqual([]);
});
