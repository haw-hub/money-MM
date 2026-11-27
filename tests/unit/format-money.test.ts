import { describe, expect, it } from "vitest";
import { formatMMK } from "@/lib/demo-data";
describe("formatMMK", () => { it("formats whole kyat with tabular grouping", () => { expect(formatMMK(1_200_000)).toBe("1,200,000 MMK"); }); it("does not introduce fractional floating-point values", () => { expect(formatMMK(0)).toBe("0 MMK"); }); });
