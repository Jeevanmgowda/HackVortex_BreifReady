import React from "react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ThemeToggle } from "@/components/ThemeToggle";
import { THEME_STORAGE_KEY } from "@/lib/theme";

describe("ThemeProvider & ThemeToggle", () => {
  let darkMatches = false;
  let changeListeners: Array<(e: MediaQueryListEvent) => void> = [];

  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    darkMatches = false;
    changeListeners = [];

    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        get matches() {
          return query === "(prefers-color-scheme: dark)" ? darkMatches : false;
        },
        media: query,
        addEventListener: (_: string, cb: (e: MediaQueryListEvent) => void) => {
          changeListeners.push(cb);
        },
        removeEventListener: (_: string, cb: (e: MediaQueryListEvent) => void) => {
          changeListeners = changeListeners.filter((l) => l !== cb);
        },
      })),
    });
  });

  it("persists Light and Dark selections and updates document class", async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );

    await user.click(screen.getByTestId("theme-dark"));
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");

    await user.click(screen.getByTestId("theme-light"));
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("follows OS theme changes in System mode without overwriting preference", async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );

    await user.click(screen.getByTestId("theme-system"));
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("system");
    expect(document.documentElement.classList.contains("dark")).toBe(false);

    act(() => {
      darkMatches = true;
      for (const cb of changeListeners) {
        cb({ matches: true } as MediaQueryListEvent);
      }
    });

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("system");
  });
});
