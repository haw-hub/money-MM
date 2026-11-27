import { z } from "zod";

export const passwordSchema = z.string().min(12).max(128);
export const credentialsSchema = z.object({ email: z.email().max(254), password: passwordSchema }).strict();
export const loginSchema = z.object({ email: z.email().max(254), password: z.string().min(1).max(128) }).strict();
export const amountSchema = z.number().int().min(0).max(1_000_000_000_000);
export const walletSchema = z.object({ name: z.string().trim().min(1).max(60), type: z.enum(["cash", "mobile", "bank", "savings", "other"]), opening_balance: amountSchema }).strict();
export const profileSchema = z.object({
  display_name: z.string().trim().min(1).max(60),
  language: z.enum(["en", "my"]),
  currency: z.literal("MMK"),
  timezone: z.string().max(64).refine(value => { try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; } catch { return false; } }),
  monthly_income_estimate: amountSchema,
  salary_day: z.number().int().min(1).max(31).nullable(),
  budget_method: z.enum(["50_30_20", "zero_based", "custom"]),
}).strict();
export const onboardingSchema = profileSchema.extend({ wallets: z.array(walletSchema).max(10) }).strict();
export const deleteSchema = z.object({ confirmation: z.literal("DELETE"), password: z.string().min(1).max(128) }).strict();
