import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ShareScoreDialog } from "@/components/ShareScoreDialog";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

afterEach(() => vi.unstubAllGlobals());

it("shares resumeshot.in when there is no public link", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { userAgent: "test", clipboard: { writeText } });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

  render(<ShareScoreDialog score={80} />);
  fireEvent.click(screen.getByRole("button", { name: /share my score/i }));

  for (const name of [/linkedin/i, /twitter/i, /whatsapp/i]) {
    const href = decodeURIComponent((await screen.findByRole("link", { name })).getAttribute("href") ?? "");
    expect(href).toContain("https://resumeshot.in");
    expect(href).not.toContain("lovable");
  }

  fireEvent.click(screen.getByRole("button", { name: "Share…" }));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith("https://resumeshot.in"));
});
