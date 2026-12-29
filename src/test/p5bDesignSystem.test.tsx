import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider, applyThemeMode, getSavedThemeMode } from "@/components/ThemeProvider";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { ScoreCard } from "@/components/design-system/ScoreCard";
import { AiModeBadge, SaveStatusIndicator } from "@/components/design-system/StatusComponents";
import { WorkspaceSidebarNav } from "@/components/design-system/WorkspaceNavigation";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import ResumeBuilder from "@/pages/tools/ResumeBuilder";
import { TEMPLATES } from "@/lib/resumeTemplates";
import { RESUME_FONTS, ensureResumeFontLoaded } from "@/lib/fonts";

describe("P5B Design System, Theme & Foundations", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
    document.documentElement.removeAttribute("data-theme");
    document.documentElement.removeAttribute("data-theme-mode");
  });

  it("supports Light, Dark, and System theme modes with persistence", () => {
    applyThemeMode("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(getSavedThemeMode()).toBe("light");

    applyThemeMode("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(getSavedThemeMode()).toBe("dark");

    // Mock matchMedia for System -> light
    const origMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;

    applyThemeMode("system");
    expect(document.documentElement.getAttribute("data-theme-mode")).toBe("system");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(getSavedThemeMode()).toBe("system");

    window.matchMedia = origMatchMedia;
  });

  it("renders ThemeToggle and Button loading state accessibly", () => {
    render(
      <ThemeProvider>
        <ThemeToggle />
        <Button loading>Saving</Button>
      </ThemeProvider>,
    );
    expect(screen.getByTestId("theme-toggle-btn")).toBeTruthy();
    const btn = screen.getByRole("button", { name: /Saving/i });
    expect(btn.hasAttribute("disabled")).toBe(true);
    expect(btn.getAttribute("aria-busy")).toBe("true");
  });

  it("renders ScoreCard and honest AI/Save status indicators", () => {
    const onAction = vi.fn();
    render(
      <div>
        <ScoreCard
          kind="job_compatibility"
          label="Job Compatibility"
          score={78}
          previousScore={71}
          meaning="Matches 7 of 9 mandatory requirements."
          actionLabel="View gaps"
          onAction={onAction}
        />
        <AiModeBadge mode="deterministic" />
        <AiModeBadge mode="live_ai" modelName="gemini-3.5-flash-lite" />
        <SaveStatusIndicator status="saved_local" />
      </div>,
    );

    expect(screen.getByText("78")).toBeTruthy();
    expect(screen.getByText("+7")).toBeTruthy();
    expect(screen.getByText("Deterministic")).toBeTruthy();
    expect(screen.getByText("Live AI (gemini-3.5-flash-lite)")).toBeTruthy();
    expect(screen.getByText("Saved locally")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /View gaps/i }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("preserves all 35 resume templates and loads template fonts on demand", () => {
    expect(TEMPLATES.length).toBe(35);
    expect(RESUME_FONTS.length).toBeGreaterThanOrEqual(20);
    ensureResumeFontLoaded("Playfair Display");
    ensureResumeFontLoaded("Playfair Display");
    const injected = document.head.querySelectorAll('link[data-resume-font="Playfair Display"]');
    expect(injected.length).toBe(1);
  });

  it("renders ResumeBuilder starter template picker without RESUME_FONTS ReferenceError", async () => {
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/tools/resume-builder?starter=choose"]}>
          <ErrorBoundary>
            <ResumeBuilder />
          </ErrorBoundary>
        </MemoryRouter>
      </ThemeProvider>,
    );
    expect(screen.queryByText(/RESUME_FONTS is not defined/i)).toBeNull();
    expect(screen.queryByText(/Something went wrong/i)).toBeNull();
    expect(await screen.findByPlaceholderText(/Search 35 templates/i)).toBeTruthy();
  });

  it("requires explicit confirmation in ErrorBoundary and preserves user-scoped resumes", () => {
    localStorage.setItem("rs:u:user-123:rs-current-resume", JSON.stringify({ name: "Priya" }));
    localStorage.setItem("rs:guest:rs-current-resume", JSON.stringify({ name: "Guest" }));

    const Bomb = () => {
      throw new Error("Simulated render crash");
    };
    const origError = console.error;
    console.error = vi.fn();

    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>,
    );

    console.error = origError;

    expect(screen.getByText("Something went wrong")).toBeTruthy();
    expect(localStorage.getItem("rs:u:user-123:rs-current-resume")).not.toBeNull();
    expect(localStorage.getItem("rs:guest:rs-current-resume")).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Clear temporary guest\/session draft & reload/i }));
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    expect(localStorage.getItem("rs:guest:rs-current-resume")).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Confirm Clear & Reload/i }));
    expect(localStorage.getItem("rs:guest:rs-current-resume")).toBeNull();
    expect(localStorage.getItem("rs:u:user-123:rs-current-resume")).not.toBeNull();
  });

  it("renders WorkspaceSidebarNav with accessible links", () => {
    render(
      <MemoryRouter initialEntries={["/tools/resume-builder"]}>
        <WorkspaceSidebarNav />
      </MemoryRouter>,
    );
    const builderLink = screen.getByRole("link", { name: "Resume Builder" });
    expect(builderLink.getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Overview" }).getAttribute("href")).toBe("/dashboard");
  });
});
