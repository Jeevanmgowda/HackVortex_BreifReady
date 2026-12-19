import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, SETTINGS_KEY, THEME_SCRIPT, parseSettings, readSettings, saveSettings } from "@/lib/settings";

// Node has no browser: a Map stands in for localStorage and a plain object for <html>.
const store = new Map<string, string>();
const html = { dataset: {} as Record<string, string> };
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  clear: () => store.clear(),
});
vi.stubGlobal("document", { documentElement: html });

describe("settings", () => {
  beforeEach(() => store.clear());

  it("defaults to dark, friendly and keeping the draft", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(readSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("falls back per field when saved values are broken", () => {
    expect(parseSettings("not json")).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings(JSON.stringify({ theme: "neon", tone: "formal" }))).toEqual({ theme: "dark", tone: "formal", keepDraft: true });
    expect(parseSettings("[1]")).toEqual(DEFAULT_SETTINGS);
  });

  it("saves, reads back and applies the theme to the page", () => {
    saveSettings({ theme: "light", tone: "whatsapp", keepDraft: false });
    expect(readSettings()).toEqual({ theme: "light", tone: "whatsapp", keepDraft: false });
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("still works when storage is blocked", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } });
    expect(readSettings()).toEqual(DEFAULT_SETTINGS);
    saveSettings({ ...DEFAULT_SETTINGS, theme: "light" });
    expect(document.documentElement.dataset.theme).toBe("light");
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), clear: () => store.clear() });
  });

  it("the head script sets the saved theme, and dark for anything unknown", () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ theme: "system" }));
    new Function(THEME_SCRIPT)();
    expect(document.documentElement.dataset.theme).toBe("system");
    localStorage.setItem(SETTINGS_KEY, "{bad");
    new Function(THEME_SCRIPT)();
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
});
