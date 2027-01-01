import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { getDeviceId } from "@/lib/device";
import { adoptGuestWork, carryGuestWork, cloudDraftNeedsBackup } from "@/lib/builder/guestWork";
import { getScopedItem, setScopedItem } from "@/lib/builder/userScopedStorage";
import { useResumeDownload } from "@/hooks/useResumeDownload";

const askForResume = vi.hoisted(() => vi.fn());
const buy = vi.hoisted(() => vi.fn());
const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));
vi.mock("@/hooks/useResumePass", () => ({ RESUME_PRICE: "₹49", useResumePass: () => ({ buy, paying: false }) }));
vi.mock("@/lib/resumeAccess", async (original) => ({
  ...(await original<typeof import("@/lib/resumeAccess")>()), askForResume, useFreeResumeLimit: () => 2,
}));

const make = vi.fn();
function Page({ format = "pdf" as const as "pdf" | "docx" }) {
  const gate = useResumeDownload("/tools/resume-builder");
  return <>{gate.dialog}<button onClick={() => void gate.download("Asha Rao", format, make)}>Get it</button></>;
}
const Where = () => <p>at {useLocation().pathname}</p>;
const show = (format: "pdf" | "docx" = "pdf") => render(
  <MemoryRouter><Routes><Route path="/" element={<Page format={format} />} /><Route path="*" element={<Where />} /></Routes></MemoryRouter>,
);

beforeEach(() => {
  localStorage.clear();
  document.cookie = "rs_device=; path=/; max-age=0";
  askForResume.mockReset(); buy.mockReset(); make.mockReset();
  auth.user = { id: "u1" };
});

describe("the mark that recognises a device", () => {
  it("survives clearing either place it is kept in", () => {
    const id = getDeviceId();
    expect(id).toMatch(/^[a-f0-9]{32}$/);
    localStorage.clear();
    expect(getDeviceId()).toBe(id);
    document.cookie = "rs_device=; path=/; max-age=0";
    expect(getDeviceId()).toBe(id);
  });
});

describe("carrying a visitor's resume into their account", () => {
  it("replaces the open resume and keeps the old one as a version", () => {
    setScopedItem("rs-current-resume", JSON.stringify({ name: "Visitor" }), null);
    setScopedItem("rs-current-resume-v2", JSON.stringify({ who: "visitor" }), null);
    setScopedItem("rs-current-resume-v2", JSON.stringify({ who: "old" }), "u1");
    carryGuestWork();

    expect(adoptGuestWork("u1")).toBe(true);
    expect(JSON.parse(getScopedItem("rs-current-resume-v2", "u1")!).who).toBe("visitor");
    const versions = JSON.parse(getScopedItem("rs-resume-versions-v2", "u1")!);
    expect(versions).toHaveLength(1);
    expect(versions[0].document.who).toBe("old");
    expect(getScopedItem("rs-current-resume", null)).toBeNull();
    expect(cloudDraftNeedsBackup("u1")).toBe(true);
    expect(adoptGuestWork("u1")).toBe(false);
  });

  it("does nothing when the person didn't sign in from the builder", () => {
    setScopedItem("rs-current-resume", JSON.stringify({ name: "Visitor" }), null);
    expect(adoptGuestWork("u1")).toBe(false);
    expect(getScopedItem("rs-current-resume", "u1")).toBeNull();
  });
});

describe("downloading", () => {
  it("asks a visitor to sign in and doesn't make a file", async () => {
    auth.user = null;
    show();
    fireEvent.click(screen.getByText("Get it"));
    fireEvent.click(await screen.findByText("Sign in or create an account"));
    expect(await screen.findByText("at /auth")).toBeInTheDocument();
    expect(make).not.toHaveBeenCalled();
    expect(askForResume).not.toHaveBeenCalled();
  });

  it("counts a free resume only after the person agrees", async () => {
    askForResume.mockResolvedValue({ allowed: true, source: "free", free_left: 2, free_limit: 2 });
    show();
    fireEvent.click(screen.getByText("Get it"));
    expect(await screen.findByText("You have 2 of 2 free resumes left.")).toBeInTheDocument();
    expect(screen.getByText("Asha Rao")).toBeInTheDocument();
    expect(askForResume).toHaveBeenLastCalledWith("Asha Rao", "pdf", false);
    expect(make).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    await waitFor(() => expect(make).toHaveBeenCalledTimes(1));
    expect(askForResume).toHaveBeenLastCalledWith("Asha Rao", "pdf", true);
  });

  it("makes no file if the last free one was used in another tab", async () => {
    askForResume.mockResolvedValueOnce({ allowed: true, source: "free", free_left: 1, free_limit: 2 })
      .mockResolvedValueOnce({ allowed: false, reason: "limit", counted_by: "account", free_limit: 2, free_left: 0 });
    show();
    fireEvent.click(screen.getByText("Get it"));
    fireEvent.click(await screen.findByRole("button", { name: "Download" }));
    expect(await screen.findByText("You've used your 2 free resumes")).toBeInTheDocument();
    expect(make).not.toHaveBeenCalled();
  });

  it("downloads straight after the payment", async () => {
    askForResume.mockResolvedValueOnce({ allowed: false, reason: "limit", counted_by: "device", free_limit: 2, free_left: 0 })
      .mockResolvedValue({ allowed: true, source: "new_pass" });
    buy.mockResolvedValue({ paid: true, ready: true });
    show();
    fireEvent.click(screen.getByText("Get it"));
    expect(await screen.findByText("This device's free resumes are used")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Pay ₹49 once"));
    await waitFor(() => expect(make).toHaveBeenCalledTimes(1));
  });

  it("lets Pro use the first name without asking, and asks before another one", async () => {
    askForResume.mockResolvedValue({ allowed: true, source: "plan", new_name: true, names_left: 3, names_limit: 3 });
    const { unmount } = show();
    fireEvent.click(screen.getByText("Get it"));
    await waitFor(() => expect(make).toHaveBeenCalledTimes(1));
    unmount();

    askForResume.mockResolvedValue({ allowed: true, source: "plan", new_name: true, names_left: 2, names_limit: 3 });
    show();
    fireEvent.click(screen.getByText("Get it"));
    expect(await screen.findByText("You can make resumes for 3 people a month. You have 2 left.")).toBeInTheDocument();
    expect(make).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    await waitFor(() => expect(make).toHaveBeenCalledTimes(2));
  });

  it("tells Pro when the next name opens, and offers one resume instead", async () => {
    askForResume.mockResolvedValue({ allowed: false, reason: "names", names_left: 0, names_limit: 3, next_at: "2027-02-12T06:00:00Z" });
    show();
    fireEvent.click(screen.getByText("Get it"));
    expect(await screen.findByText("You've made resumes for 3 people this month")).toBeInTheDocument();
    expect(screen.getByText(/You can add another person on 12 February/)).toBeInTheDocument();
    expect(screen.getByText("Pay ₹49 once")).toBeInTheDocument();
    expect(screen.queryByText(/Pro is/)).toBeNull();
    expect(make).not.toHaveBeenCalled();
  });

  it("offers Max, not ₹49, for a Word file", async () => {
    askForResume.mockResolvedValue({ allowed: false, reason: "word", plan: "free", word: false, free_limit: 2, free_left: 1 });
    show("docx");
    fireEvent.click(screen.getByText("Get it"));
    expect(await screen.findByText("Word files come with Max")).toBeInTheDocument();
    expect(screen.getByText(/The PDF is still free for you/)).toBeInTheDocument();
    expect(screen.queryByText("Pay ₹49 once")).toBeNull();
    expect(screen.getByText("See Max")).toHaveAttribute("href", "/pricing?plan=max");
    expect(make).not.toHaveBeenCalled();
  });

  it("goes back to the choice when the payment window is closed", async () => {
    askForResume.mockResolvedValue({ allowed: false, reason: "limit", free_limit: 2, free_left: 0 });
    buy.mockResolvedValue({ paid: false, ready: false });
    show();
    fireEvent.click(screen.getByText("Get it"));
    await screen.findByText("Pay ₹49 once");
    await act(async () => { fireEvent.click(screen.getByText("Pay ₹49 once")); });
    expect(await screen.findByText("Pay ₹49 once")).toBeInTheDocument();
    expect(make).not.toHaveBeenCalled();
  });
});
