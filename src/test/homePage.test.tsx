import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider, getSavedThemeMode } from "@/components/ThemeProvider";
import { initTheme } from "@/components/ThemeToggle";
import { resetTour, shouldAutoStartTour } from "@/components/OnboardingTour";
import { getScopedItem } from "@/lib/builder/userScopedStorage";
import Index from "@/pages/Index";
import ResumeBuilder from "@/pages/tools/ResumeBuilder";

// The motion needs a real browser; the page around it doesn't.
vi.mock("@/components/home/homePage", () => ({ startHome: () => () => {} }));
vi.mock("@/lib/extractText", () => ({ extractTextFromFile: vi.fn() }));

vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

const home = () => render(<ThemeProvider><MemoryRouter><Index /></MemoryRouter></ThemeProvider>);

describe("home page", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
    window.history.replaceState(null, "", "/");
  });

  it("opens dark for everyone, and remembers light only once it is picked", () => {
    localStorage.setItem("rs-theme", "light"); // saved by the old site without asking
    initTheme();
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    home();
    expect(localStorage.getItem("rs-theme-choice")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Switch to light mode" }));
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(getSavedThemeMode()).toBe("light");
  });

  it("opens the free check in place, without an account", async () => {
    home();
    fireEvent.click(screen.getAllByRole("link", { name: "Check my resume" })[0]);
    expect(await screen.findByText("Check your resume against a job")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Check my match/ })).toBeTruthy();
  });

  it("starts the tour by itself only after it was asked for", () => {
    expect(shouldAutoStartTour()).toBe(false);
    resetTour();
    expect(shouldAutoStartTour()).toBe(true);
  });

  it("opens the builder with the template picked on the home page, once", async () => {
    window.history.replaceState(null, "", "/tools/resume-builder?template=harvard-classic");
    render(<ThemeProvider><MemoryRouter><ResumeBuilder /></MemoryRouter></ThemeProvider>);
    // Past the "Start your resume" step already, and the template is kept with the first words typed
    fireEvent.change((await screen.findAllByLabelText("Full Name", {}, { timeout: 8000 }))[0], { target: { value: "Ananya" } });
    await waitFor(() => expect(getScopedItem("rs-current-template")).toBe("harvard-classic"), { timeout: 8000 });
    expect(window.location.search).toBe("");
  }, 20000);
});
