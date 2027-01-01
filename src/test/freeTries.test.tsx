import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const state = vi.hoisted(() => ({
  user: { id: "u1" } as { id: string } | null,
  plan: "free" as string | null,
  tries: { rewrite: null as string | null, compare: false, skill_gap: false },
  rpcFails: false,
  calls: [] as Array<{ name: string; body: Record<string, unknown> }>,
  answer: {} as Record<string, unknown>,
}));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: state.user, loading: false }) }));
vi.mock("@/hooks/usePlan", () => ({ usePlan: () => state.plan, hasPro: (p: string | null) => p === "pro" || p === "max" }));
vi.mock("@/components/Navbar", () => ({ Navbar: () => null }));
vi.mock("@/lib/device", () => ({ getDevice: async () => ({ id: "d", look: "l" }) }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: async () => (state.rpcFails ? { data: null, error: { message: "x" } } : { data: state.tries, error: null }),
    functions: {
      invoke: async (name: string, { body }: { body: Record<string, unknown> }) => {
        state.calls.push({ name, body });
        if (name === "ats-score") return { data: { score: String(body.resume).includes("good") ? 80 : 55, matched_keywords: ["a"], missing_keywords: ["b"], missing_count: 7, improvements: [] }, error: null };
        return state.answer;
      },
    },
  },
}));

import AtsCompareTool from "@/pages/tools/AtsCompareTool";
import SkillGapTool from "@/pages/tools/SkillGapTool";

const open = (page: React.ReactElement) => render(<MemoryRouter>{page}</MemoryRouter>);
const fillCompare = async () => {
  fireEvent.change(await screen.findByPlaceholderText(/Paste the JD/), { target: { value: "Marketing manager" } });
  fireEvent.change(screen.getByPlaceholderText("Paste resume 1..."), { target: { value: "good resume" } });
  fireEvent.change(screen.getByPlaceholderText("Paste resume 2..."), { target: { value: "other resume" } });
  fireEvent.click(screen.getByRole("button", { name: /Score and compare/ }));
};

beforeEach(() => {
  Object.assign(state, { user: { id: "u1" }, plan: "free", tries: { rewrite: null, compare: false, skill_gap: false }, rpcFails: false, calls: [], answer: { data: { allowed: true }, error: null } });
});

describe("free tries of Pro tools", () => {
  it("asks a visitor to sign in", async () => {
    state.user = null;
    open(<AtsCompareTool />);
    expect(await screen.findByRole("link", { name: "Sign in to try it" })).toHaveAttribute("href", "/auth");
  });

  it("compares two resumes once, without using resume checks", async () => {
    open(<AtsCompareTool />);
    await fillCompare();
    expect(await screen.findByText("Leaderboard")).toBeInTheDocument();
    expect(state.calls.filter((c) => c.name === "ats-score").every((c) => c.body.preview === true)).toBe(true);
    expect(state.calls.filter((c) => c.name === "resume-access").map((c) => c.body.kind)).toEqual(["compare"]);
    expect(screen.getAllByText(/7 missing/)).toHaveLength(2);
    expect(screen.queryByRole("button", { name: /Score and compare/ })).toBeNull();
    expect(screen.getByRole("link", { name: "See plans" })).toBeInTheDocument();
  });

  it("shows no scores when the server refuses the try", async () => {
    state.answer = { data: { allowed: false, counted_by: "device" }, error: null };
    open(<AtsCompareTool />);
    await fillCompare();
    await waitFor(() => expect(state.calls.some((c) => c.name === "resume-access")).toBe(true));
    await waitFor(() => expect(screen.getByRole("button", { name: /Score and compare/ })).toBeEnabled());
    expect(screen.queryByText("Leaderboard")).toBeNull();
    expect(screen.queryByText("/100")).toBeNull();
  });

  it("shows the example and the plans after the try is used", async () => {
    state.tries = { rewrite: null, compare: true, skill_gap: true };
    open(<AtsCompareTool />);
    expect(await screen.findByText("You've used your free try")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/Paste the JD/)).toBeNull();
  });

  it("stays locked when it can't tell", async () => {
    state.rpcFails = true;
    open(<SkillGapTool />);
    expect(await screen.findByText("Make yours with Pro")).toBeInTheDocument();
  });

  it("leaves Pro as it was", async () => {
    state.plan = "pro";
    open(<AtsCompareTool />);
    expect(await screen.findByText("Uses 1 resume check for each resume")).toBeInTheDocument();
    await fillCompare();
    expect(await screen.findByText("Leaderboard")).toBeInTheDocument();
    expect(state.calls.some((c) => c.body.preview || c.name === "resume-access")).toBe(false);
  });

  const askGaps = async () => {
    fireEvent.change(await screen.findByPlaceholderText(/Paste your resume text/), { target: { value: "Marketing intern. Ran campaigns in Excel." } });
    fireEvent.change(screen.getByPlaceholderText(/Paste the job description/), { target: { value: "Marketing manager. Must know SQL and Excel." } });
    fireEvent.click(screen.getByRole("button", { name: /Find skill gaps/ }));
  };

  it("makes one skill gap plan and sends the device along", async () => {
    state.answer = { data: { gaps: [{ skill: "SQL basics", why: "Asked for" }] }, error: null };
    open(<SkillGapTool />);
    await askGaps();
    expect(await screen.findByText("SQL basics")).toBeInTheDocument();
    expect(state.calls[0].body.device).toEqual({ id: "d", look: "l" });
    expect(screen.queryByRole("button", { name: /Find skill gaps/ })).toBeNull();
  });

  it("shows nothing when the skill gap try was used elsewhere", async () => {
    state.answer = { data: null, error: { context: { error: "Used already.", code: "free_used" } } };
    open(<SkillGapTool />);
    await askGaps();
    expect(await screen.findByRole("link", { name: "See plans" })).toBeInTheDocument();
    expect(screen.queryByTestId("v2-skill-gap-results")).toBeNull();
  });
});
