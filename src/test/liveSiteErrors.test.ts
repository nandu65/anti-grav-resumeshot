import { beforeEach, describe, expect, it, vi } from "vitest";
import { claimUpdateReload } from "@/lib/updateRecovery";
import { subscribeWithRazorpay } from "@/lib/razorpay";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));

const missing = new Error("Failed to fetch dynamically imported module: https://resumeshot.in/assets/Pricing-old.js");

describe("page files missing after an update", () => {
  beforeEach(() => sessionStorage.clear());

  it("reloads once, then not again within a minute", () => {
    expect(claimUpdateReload(missing, 1_000_000)).toBe(true);
    expect(claimUpdateReload(missing, 1_030_000)).toBe(false);
    expect(claimUpdateReload(missing, 1_061_000)).toBe(true);
  });

  it("does not reload for other errors", () => {
    expect(claimUpdateReload(new Error("x is undefined"), 1_000_000)).toBe(false);
  });
});

describe("checkout messages", () => {
  const refuse = (status: number, error: string) =>
    invoke.mockResolvedValue({
      data: null,
      error: { message: "Edge Function returned a non-2xx status code", context: new Response(JSON.stringify({ error }), { status }) },
    });

  beforeEach(() => {
    (window as unknown as { Razorpay: unknown }).Razorpay = vi.fn();
  });

  it("says payments aren't available when Razorpay isn't set up", async () => {
    refuse(500, "Razorpay not configured");
    expect((await subscribeWithRazorpay({ tier: "pro" })).error).toMatch(/aren't available yet/);
  });

  it("shows the server's own reason otherwise", async () => {
    refuse(500, "Plan is inactive");
    expect((await subscribeWithRazorpay({ tier: "pro" })).error).toBe("Plan is inactive");
  });
});
