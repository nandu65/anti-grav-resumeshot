import { execSync } from "node:child_process";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AskQuery } from "@/components/Support";

const phone = (agent: string) => vi.spyOn(navigator, "userAgent", "get").mockReturnValue(agent);
const pill = () => screen.getByRole("link", { name: "Ask a query" });
afterEach(() => vi.restoreAllMocks());

describe("the Ask a query pill", () => {
  it("opens a Gmail message in a new tab on a laptop", () => {
    phone("Mozilla/5.0 (Windows NT 10.0; Win64; x64)");
    render(<AskQuery />);
    const url = new URL(pill().getAttribute("href")!);
    expect(url.origin).toBe("https://mail.google.com");
    expect(url.searchParams.get("to")).toBe("support@resumeshot.in");
    expect(pill()).toHaveAttribute("target", "_blank");
  });

  it("opens the mail app on a phone", () => {
    phone("Mozilla/5.0 (Linux; Android 14)");
    render(<AskQuery />);
    expect(pill().getAttribute("href")).toMatch(/^mailto:support@resumeshot\.in\?subject=/);
    expect(pill()).not.toHaveAttribute("target");
  });

  it("copies the address", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<AskQuery />);
    fireEvent.click(screen.getByRole("button", { name: "Copy support@resumeshot.in" }));
    expect(await screen.findByText("Copied")).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith("support@resumeshot.in");
  });

  it("is the only support address on the site", () => {
    const old = execSync('git grep -il "support.resumeshot@gmail" -- src ":!src/test" || exit 0', { encoding: "utf8" });
    expect(old.trim()).toBe("");
  });
});
