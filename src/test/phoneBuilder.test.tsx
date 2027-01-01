import { readFileSync } from "node:fs";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PhoneTip } from "@/components/builder/PhoneTip";

const width = window.innerWidth;
const setWidth = (value: number) => Object.defineProperty(window, "innerWidth", { value, configurable: true, writable: true });

afterEach(() => {
  localStorage.clear();
  setWidth(width);
});

describe("the laptop tip on a phone", () => {
  it("shows once, and lets people carry on", async () => {
    setWidth(390);
    const first = render(<PhoneTip signedIn />);
    expect(screen.getByText("You can do it all right here")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continue on my phone" }));
    await waitFor(() => expect(screen.queryByText("You can do it all right here")).toBeNull());
    first.unmount();
    render(<PhoneTip signedIn />);
    expect(screen.queryByText("You can do it all right here")).toBeNull();
  });

  it("stays away on a laptop", () => {
    setWidth(1366);
    render(<PhoneTip signedIn={false} />);
    expect(screen.queryByText("You can do it all right here")).toBeNull();
  });
});

describe("pop-ups fit the part of a phone screen in view", () => {
  it.each(["dialog", "alert-dialog"])("%s", (name) => {
    expect(readFileSync(`src/components/ui/${name}.tsx`, "utf8")).toContain("max-h-[calc(100dvh-1rem)]");
  });

  it("the builder has no screen-height size that ignores the browser's bars", () => {
    expect(readFileSync("src/pages/tools/ResumeBuilder.tsx", "utf8")).not.toMatch(/\[\d+vh\]/);
  });
});
