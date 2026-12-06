import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider, applyThemeMode, getSavedThemeMode } from "@/components/ThemeProvider";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { ScoreCard } from "@/components/design-system/ScoreCard";
import { AiModeBadge, SaveStatusIndicator } from "@/components/design-system/StatusComponents";
import { WorkspaceSidebarNav } from "@/components/design-system/WorkspaceNavigation";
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
    const injected = document.head.querySelector('link[data-resume-font="Playfair Display"]');
    expect(injected).not.toBeNull();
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
